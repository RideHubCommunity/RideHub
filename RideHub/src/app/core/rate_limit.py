"""A limit on wrong passwords

After MAX_FAILURES wrong passwords for the same email from the same address
within WINDOW_SECONDS, that email is blocked from that address until the oldest
of those failures is WINDOW_SECONDS old. A correct login clears the count.
Other computers can still log in to the same account, so a stranger can't
lock the real owner out.

The counts live in the backend's memory. 
"""

import math
import time
from threading import Lock


MAX_FAILURES = 5
WINDOW_SECONDS = 15 * 60

# Past this many remembered keys, old ones are swept out, so memory stays small.
MAX_KEYS = 10_000


class LoginLimiter:
    def __init__(
        self,
        max_failures: int = MAX_FAILURES,
        window_seconds: int = WINDOW_SECONDS,
        clock=time.monotonic,
    ):
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self._clock = clock
        self._failures: dict[str, list[float]] = {}
        self._lock = Lock()

    def _recent(self, key: str) -> list[float]:
        # The failures for this key that are still inside the window.
        cutoff = self._clock() - self.window_seconds
        recent = [moment for moment in self._failures.get(key, []) if moment > cutoff]
        if recent:
            self._failures[key] = recent
        else:
            self._failures.pop(key, None)
        return recent

    def seconds_blocked(self, key: str) -> int:
        """How many seconds this key must still wait, or 0 if it may try now."""
        with self._lock:
            recent = self._recent(key)
            if len(recent) < self.max_failures:
                return 0
            return max(1, math.ceil(recent[0] + self.window_seconds - self._clock()))

    def add_failure(self, key: str) -> None:
        with self._lock:
            if len(self._failures) >= MAX_KEYS:
                for old_key in list(self._failures):
                    self._recent(old_key)
            recent = self._recent(key)
            recent.append(self._clock())
            self._failures[key] = recent

    def clear(self, key: str) -> None:
        """Forget the failures for this key (after a correct login)."""
        with self._lock:
            self._failures.pop(key, None)

    def reset(self) -> None:
        """Forget everything (used by the tests)."""
        with self._lock:
            self._failures.clear()


# The one limiter the login route uses.
login_limiter = LoginLimiter()