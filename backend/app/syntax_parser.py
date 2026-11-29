from dataclasses import dataclass, field

import tree_sitter_javascript
import tree_sitter_python
from app.schemas import Analysis, BlockKind, CodeBlock, Language
from tree_sitter import Language as TreeSitterLanguage
from tree_sitter import Node, Parser


@dataclass(frozen=True)
class Grammar:
    """Which tree-sitter node types mean what, for one language."""

    parser: Parser
    kinds: dict[str, BlockKind]  # node type -> kind of block
    call: str  # node type of a function call
    comprehensions: frozenset[str] = frozenset()  # Python: [x for x in items]
    iterator_methods: frozenset[str] = frozenset()  # JS: items.map(...), items.forEach(...)


GRAMMARS: dict[Language, Grammar] = {
    "python": Grammar(
        parser=Parser(TreeSitterLanguage(tree_sitter_python.language())),
        kinds={
            "function_definition": "function",
            "class_definition": "class",
            "for_statement": "loop",
            "while_statement": "loop",
            "if_statement": "branch",
            "match_statement": "branch",
            "try_statement": "try",
        },
        call="call",
        comprehensions=frozenset(
            {"list_comprehension", "set_comprehension", "dictionary_comprehension", "generator_expression"}
        ),
    ),
    "javascript": Grammar(
        parser=Parser(TreeSitterLanguage(tree_sitter_javascript.language())),
        kinds={
            "function_declaration": "function",
            "generator_function_declaration": "function",
            "function_expression": "function",
            "generator_function": "function",
            "arrow_function": "function",
            "method_definition": "function",
            "class_declaration": "class",
            "class": "class",
            "for_statement": "loop",
            "for_in_statement": "loop",  # also covers for...of
            "while_statement": "loop",
            "do_statement": "loop",
            "if_statement": "branch",
            "switch_statement": "branch",
            "try_statement": "try",
        },
        call="call_expression",
        iterator_methods=frozenset(
            {"map", "forEach", "filter", "reduce", "reduceRight", "some", "every", "find", "findIndex", "flatMap"}
        ),
    ),
}


@dataclass
class _Findings:
    blocks: list[CodeBlock] = field(default_factory=list)
    error_lines: set[int] = field(default_factory=set)
    recursive: set[str] = field(default_factory=set)


def analyze(code: str, language: Language) -> Analysis:
    grammar = GRAMMARS[language]
    tree = grammar.parser.parse(code.encode("utf-8"))

    findings = _Findings()
    _walk(tree.root_node, grammar, findings, loop_depth=0, function=None)

    # Number the blocks top to bottom, the way you'd read the code.
    blocks = sorted(findings.blocks, key=lambda block: (block.start_line, -block.end_line))
    for number, block in enumerate(blocks, start=1):
        block.id = f"b{number}"

    return Analysis(
        language=language,
        line_count=len(code.splitlines()),
        syntax_errors=sorted(findings.error_lines),
        blocks=blocks,
        max_loop_depth=max((block.loop_depth or 0 for block in blocks), default=0),
        recursive_functions=sorted(findings.recursive),
    )


def _walk(node: Node, grammar: Grammar, findings: _Findings, loop_depth: int, function: str | None) -> None:
    """Visits every node once and records the ones that matter."""
    # tree-sitter doesn't stop at invalid code: it marks the broken part and keeps going.
    if node.is_error or node.is_missing:
        findings.error_lines.add(node.start_point.row + 1)

    kind = grammar.kinds.get(node.type)
    name = _name(node)
    start_row = node.start_point.row

    if kind == "function" and node.parent is not None and node.parent.type == "arguments":
        # A JS callback like items.map(x => x * 2). The call is already counted as a loop,
        # and a separate block for the arrow function would just repeat it.
        kind = None
    if kind == "branch" and node.parent is not None and node.parent.type == "else_clause":
        # JS "else if": part of the same if/else chain, not a new branch.
        kind = None

    levels = _loop_levels(node, grammar)
    receiver = None
    if levels:
        kind = "loop"
        if node.type in grammar.comprehensions:
            name = node.type.replace("_", " ")  # "list comprehension"
        elif node.type == grammar.call:
            name = f".{_callee(node)[0]}()"  # ".map()"
            # In items.filter(...).map(...), .filter() runs BEFORE .map(), not inside it.
            # Only the callback is inside the loop, so the part before ".map" keeps the outer depth.
            receiver = node.child_by_field_name("function")
            method = receiver.child_by_field_name("property") if receiver is not None else None
            if method is not None:
                start_row = method.start_point.row  # start the block at ".map", not at "items"
    inner_depth = loop_depth + levels

    if node.type == grammar.call and function is not None and _callee(node)[0] == function:
        findings.recursive.add(function)

    if kind is not None:
        findings.blocks.append(
            CodeBlock(
                id="",  # numbered in analyze(), once all blocks are found
                kind=kind,
                name=name if kind in ("function", "class", "loop") else None,
                start_line=start_row + 1,
                end_line=node.end_point.row + 1,
                loop_depth=inner_depth if kind == "loop" else None,
            )
        )
        if kind == "function":
            function = name  # calls inside this body are checked against this name

    for child in node.children:
        depth = loop_depth if child == receiver else inner_depth
        _walk(child, grammar, findings, depth, function)


def _loop_levels(node: Node, grammar: Grammar) -> int:
    """How many levels of looping this node adds (0 if it isn't a loop)."""
    if grammar.kinds.get(node.type) == "loop":
        return 1
    if node.type in grammar.comprehensions:
        # [a * b for a in xs for b in ys] is two nested loops written on one line.
        return sum(1 for child in node.named_children if child.type == "for_in_clause")
    if node.type == grammar.call:
        callee, is_method = _callee(node)
        if is_method and callee in grammar.iterator_methods:
            return 1
    return 0


def _name(node: Node) -> str | None:
    target = node.child_by_field_name("name")
    if target is None and node.parent is not None and node.parent.type == "variable_declarator":
        target = node.parent.child_by_field_name("name")  # JS: const add = (a, b) => a + b
    return target.text.decode() if target is not None and target.text else None


def _callee(call: Node) -> tuple[str | None, bool]:
    """The called function's name, and whether it's a method call like obj.name()."""
    target = call.child_by_field_name("function")
    if target is None or target.text is None:
        return None, False
    if target.type == "identifier":
        return target.text.decode(), False
    for field_name in ("attribute", "property"):  # Python obj.name / JS obj.name
        member = target.child_by_field_name(field_name)
        if member is not None and member.text:
            return member.text.decode(), True
    return None, False