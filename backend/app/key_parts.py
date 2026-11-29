import logging

from app.schemas import Analysis, BlockNote, KeyPart

logger = logging.getLogger("decode")

MAX_NOTE_CHARS = 200


def attach_notes(analysis: Analysis, notes: list[BlockNote]) -> list[KeyPart]:
    """Every parser block, in order, with the model's note (or None if it wrote none)."""
    known_ids = {block.id for block in analysis.blocks}
    note_by_id: dict[str, str] = {}

    for item in notes:
        block_id = item.block_id.strip().strip("[]").strip()  # accept "[b3]" as well as "b3"
        text = item.note.strip()[:MAX_NOTE_CHARS].rstrip()

        if block_id not in known_ids:
            logger.warning("Dropped a note for unknown block id %r", block_id)
            continue
        if text and block_id not in note_by_id:  # keep the first note per block
            note_by_id[block_id] = text

    return [KeyPart(**block.model_dump(), note=note_by_id.get(block.id)) for block in analysis.blocks]
