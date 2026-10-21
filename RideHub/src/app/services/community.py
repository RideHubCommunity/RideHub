from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.community import Comment, Post, Reaction
from app.models.user import User
from app.repository import cleanup
from app.repository import community as repository
from app.schemas.common import Pagination
from app.schemas.community import (
    CommentCreate,
    CommentRead,
    PostCreate,
    PostFilters,
    PostRead,
    PostUpdate,
    ReactionCreate,
    ReactionRead,
)
from app.services.common import commit, forbidden, not_found, user_summary


def _post_response(row) -> PostRead:
    post = row.Post

    return PostRead(
        id=post.id,
        user_id=post.user_id,
        author=user_summary(row),
        content=post.content,
        image_url=post.image_url,
        created_at=post.created_at,
        comment_count=row.comment_count,
        reaction_count=row.reaction_count,
    )


def list_posts(db: Session, filters: PostFilters):
    rows, total = repository.list_posts(db, filters)
    return [_post_response(row) for row in rows], total


def get_post(db: Session, post_id: int) -> PostRead:
    row = repository.get_post(db, post_id)

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Post not found.",
        )

    return _post_response(row)


def list_comments(
    db: Session,
    post_id: int,
    paging: Pagination,
):
    if not repository.post_exists(db, post_id):
        raise HTTPException(
            status_code=404,
            detail="Post not found.",
        )

    rows, total = repository.list_comments(db, post_id, paging)

    items = [
        CommentRead(
            id=row.Comment.id,
            post_id=row.Comment.post_id,
            user_id=row.Comment.user_id,
            author=user_summary(row),
            content=row.Comment.content,
            created_at=row.Comment.created_at,
        )
        for row in rows
    ]

    return items, total

# ---------- writes (login required) ----------

def _own_post(db: Session, user: User, post_id: int) -> Post:
    post = db.get(Post, post_id)
    if post is None:
        raise not_found("Post")
    if post.user_id != user.id:
        raise forbidden("You can only change your own posts.")
    return post


def create_post(db: Session, user: User, body: PostCreate) -> PostRead:
    post = Post(user_id=user.id, **body.model_dump())
    db.add(post)
    commit(db)
    return get_post(db, post.id)


def update_post(db: Session, user: User, post_id: int, body: PostUpdate) -> PostRead:
    post = _own_post(db, user, post_id)
    for field, value in body.changes().items():
        setattr(post, field, value)
    commit(db)
    return get_post(db, post.id)


def delete_post(db: Session, user: User, post_id: int) -> None:
    post = _own_post(db, user, post_id)
    cleanup.delete_posts(db, [post.id])
    commit(db)


def add_comment(
    db: Session, user: User, post_id: int, body: CommentCreate
) -> CommentRead:
    if not repository.post_exists(db, post_id):
        raise not_found("Post")

    comment = Comment(post_id=post_id, user_id=user.id, content=body.content)
    db.add(comment)
    commit(db)

    row = repository.get_comment(db, comment.id)
    return CommentRead(
        id=row.Comment.id,
        post_id=row.Comment.post_id,
        user_id=row.Comment.user_id,
        author=user_summary(row),
        content=row.Comment.content,
        created_at=row.Comment.created_at,
    )


def react(
    db: Session, user: User, post_id: int, body: ReactionCreate
) -> ReactionRead:
    if not repository.post_exists(db, post_id):
        raise not_found("Post")

    # One reaction per user per post: posting again replaces the type.
    reaction = repository.get_reaction(db, post_id, user.id)
    if reaction is None:
        reaction = Reaction(
            post_id=post_id,
            user_id=user.id,
            reaction_type=body.reaction_type,
        )
        db.add(reaction)
    else:
        reaction.reaction_type = body.reaction_type

    commit(db, "Reaction was changed at the same time; try again.")
    db.refresh(reaction)
    return ReactionRead.model_validate(reaction)


def remove_reaction(db: Session, user: User, post_id: int) -> None:
    if not repository.post_exists(db, post_id):
        raise not_found("Post")

    reaction = repository.get_reaction(db, post_id, user.id)
    if reaction is None:
        raise not_found("Reaction")

    db.delete(reaction)
    commit(db)
