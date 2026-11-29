"""Repair request states and who may move a request between them.

The proposal (section 10, "Measurement ambiguity") asks for every
request/tracking state to be defined before development, so the
definitions live here and are served at GET /api/meta.
"""

STATUSES: dict[str, tuple[str, str]] = {
    "submitted": ("Submitted", "Owner has sent the request; the shop has not responded yet."),
    "accepted": ("Accepted", "Shop has agreed to take the job; device not yet examined."),
    "diagnosing": ("Diagnosing", "Shop has the device and is finding the cause and the cost."),
    "awaiting_parts": ("Awaiting parts", "Repair is waiting for a part to arrive."),
    "in_repair": ("In repair", "Repair work is underway."),
    "ready_for_pickup": ("Ready for pickup", "Repair is finished; the owner can collect the device."),
    "completed": ("Completed", "Owner has collected the repaired device. Counts as a completed repair."),
    "rejected": ("Rejected", "Shop declined the request before starting work."),
    "cancelled": ("Cancelled", "Request was withdrawn before the repair was finished."),
}

ORDER = list(STATUSES)
CLOSED = {"completed", "rejected", "cancelled"}

# Moves a shop may make.
SHOP_TRANSITIONS: dict[str, set[str]] = {
    "submitted": {"accepted", "rejected"},
    "accepted": {"diagnosing", "cancelled"},
    "diagnosing": {"awaiting_parts", "in_repair", "cancelled"},
    "awaiting_parts": {"in_repair", "cancelled"},
    "in_repair": {"ready_for_pickup"},
    "ready_for_pickup": {"completed"},
}

# States from which the owner may still cancel (before the repair work starts).
OWNER_CANCELLABLE = {"submitted", "accepted", "diagnosing", "awaiting_parts"}


def label(status: str) -> str:
    return STATUSES.get(status, (status, ""))[0]


def shop_can_move(current: str, new: str) -> bool:
    return new in SHOP_TRANSITIONS.get(current, set())
