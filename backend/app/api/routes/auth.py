from fastapi import APIRouter, Request, status

from app.api.deps import CurrentUser, RepoDep, limiter
from app.core.errors import Conflict, Unauthorized
from app.core.security import create_token, decode_token, hash_password, verify_password
from app.schemas import LoginRequest, RefreshRequest, SignupRequest, TokenPair, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])

# Verified against when the email is unknown, so response time doesn't reveal which
# emails are registered.
_DUMMY_HASH = hash_password("timing-equalizer-not-a-real-password")


def _tokens(user_id: int) -> TokenPair:
    return TokenPair(access_token=create_token(user_id, "access"), refresh_token=create_token(user_id, "refresh"))


@router.post("/signup", response_model=TokenPair, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
def signup(request: Request, body: SignupRequest, repo: RepoDep) -> TokenPair:
    email = body.email.lower()
    if repo.get_user_by_email(email):
        raise Conflict("An account with this email already exists", code="email_taken")
    user = repo.create_user(name=body.name, email=email, password_hash=hash_password(body.password))
    return _tokens(user["id"])


@router.post("/login", response_model=TokenPair)
@limiter.limit("10/minute")
def login(request: Request, body: LoginRequest, repo: RepoDep) -> TokenPair:
    user = repo.get_user_by_email(body.email.lower())
    valid = verify_password(body.password, user["password_hash"] if user else _DUMMY_HASH)
    if not (user and valid):
        raise Unauthorized("Incorrect email or password", code="invalid_credentials")
    return _tokens(user["id"])


@router.post("/refresh", response_model=TokenPair)
@limiter.limit("30/minute")
def refresh(request: Request, body: RefreshRequest, repo: RepoDep) -> TokenPair:
    user_id = decode_token(body.refresh_token, "refresh")
    if not repo.get_user(user_id):
        raise Unauthorized("Account no longer exists")
    return _tokens(user_id)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> dict:
    return user
