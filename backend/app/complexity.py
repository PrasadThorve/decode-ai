from app.schemas import Complexity

NOT_BIG_O = "The model's answer wasn't in Big-O form."


def check_complexity(complexity: Complexity) -> Complexity:
    """Passes the model's answer through, unless it claims a result that isn't in Big-O form."""
    if not complexity.detectable:
        # Not detectable: time and space must be empty, whatever the model put there.
        return Complexity(detectable=False, time=None, space=None, reason=complexity.reason.strip())

    if not (_is_big_o(complexity.time) and _is_big_o(complexity.space)):
        return Complexity(detectable=False, time=None, space=None, reason=NOT_BIG_O)
    return complexity


def _is_big_o(value: str | None) -> bool:
    return value is not None and value.strip().startswith("O(")
