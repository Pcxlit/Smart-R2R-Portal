from sqlalchemy.orm import Session

from app.models import Notification


def notify(db: Session, user_id: int, message: str, link: str = "") -> None:
    """Queue an in-app notification (committed with the caller's transaction)."""
    db.add(Notification(user_id=user_id, message=message[:500], link=link))
