from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.community import Comment, Post, Reaction
from app.repository.common import paginate, user_cards
from app.schemas.common import Pagination
from app.schemas.community import PostFilters


def _post_query():
    comments = (
        select(
            Comment.post_id,
            func.count(Comment.id).label("count"),
        )
        .group_by(Comment.post_id)
        .subquery()
    )

    reactions = (
        select(
            Reaction.post_id,
            func.count(Reaction.id).label("count"),
        )
        .group_by(Reaction.post_id)
        .subquery()
    )

    authors = user_cards()
    reaction_count = func.coalesce(reactions.c.count, 0)

    statement = (
        select(
            Post,
            *authors.c,
            func.coalesce(
                comments.c.count, 0
            ).label("comment_count"),
            reaction_count.label("reaction_count"),
        )
        .join(
            authors,
            authors.c.card_user_id == Post.user_id,
        )
        .outerjoin(comments, comments.c.post_id == Post.id)
        .outerjoin(reactions, reactions.c.post_id == Post.id)
    )

    return statement, reaction_count


def list_posts(db: Session, filters: PostFilters):
    statement, reaction_count = _post_query()

    if filters.sort == "popular":
        statement = statement.order_by(reaction_count.desc())

    statement = statement.order_by(
        Post.created_at.desc(),
        Post.id.desc(),
    )

    return paginate(db, statement, filters)


def get_post(db: Session, post_id: int):
    statement, _ = _post_query()

    return db.execute(
        statement.where(Post.id == post_id)
    ).one_or_none()


def post_exists(db: Session, post_id: int) -> bool:
    return db.scalar(
        select(Post.id).where(Post.id == post_id)
    ) is not None


def list_comments(
    db: Session,
    post_id: int,
    paging: Pagination,
):
    authors = user_cards()

    statement = (
        select(Comment, *authors.c)
        .join(
            authors,
            authors.c.card_user_id == Comment.user_id,
        )
        .where(Comment.post_id == post_id)
        .order_by(Comment.created_at, Comment.id)
    )

    return paginate(db, statement, paging)

def get_comment(db: Session, comment_id: int):
    authors = user_cards()

    return db.execute(
        select(Comment, *authors.c)
        .join(authors, authors.c.card_user_id == Comment.user_id)
        .where(Comment.id == comment_id)
    ).one_or_none()


def get_reaction(db: Session, post_id: int, user_id: int):
    return db.scalar(
        select(Reaction).where(
            Reaction.post_id == post_id,
            Reaction.user_id == user_id,
        )
    )
