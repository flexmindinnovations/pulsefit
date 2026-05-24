import os
import sys
import asyncio

# Portably inject parent directory to path so pytest finds 'app'
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from collections.abc import Generator, AsyncGenerator
import pytest
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import AsyncSessionLocal, engine

@pytest.fixture(scope="session")
def event_loop() -> Generator[asyncio.AbstractEventLoop, None, None]:
    """Create an instance of the default event loop for each test case."""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()

@pytest.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Yields a test database session that rolls back after each test."""
    async with AsyncSessionLocal() as session:
        yield session
        await session.rollback()
    # Cleanly dispose engine pool to prevent "Event loop is closed" on Windows
    await engine.dispose()
