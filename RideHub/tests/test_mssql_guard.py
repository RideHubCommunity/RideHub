import pytest
from sqlalchemy import select
from sqlalchemy.exc import CompileError

from app.core.dependencies import get_db
from app.main import app
from app.models.user import User


def test_queries_are_compiled_for_sql_server(client):
    """Guard check: a query T-SQL can't express must fail in the test DB too."""
    db = next(app.dependency_overrides[get_db]())
    with pytest.raises(CompileError):
        db.execute(select(User).offset(5).limit(5))  # OFFSET without ORDER BY
