"""
Communications Router — automation rules, message templates, delivery logs, manual send.

Rules:
  GET    /communications/rules         — List all rules (paginated)
  POST   /communications/rules         — Create rule
  PUT    /communications/rules/{id}    — Update rule
  DELETE /communications/rules/{id}    — Delete rule

Templates:
  GET    /communications/templates     — List templates (filter by key, language)
  POST   /communications/templates     — Create template
  PUT    /communications/templates/{id} — Update template

Logs:
  GET    /communications/logs          — Paginated logs (filter: channel, status, member_id)

Send:
  POST   /communications/send          — Manual send (stubbed — logs with status=pending)
"""
from __future__ import annotations

import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_admin
from app.models.communications import (
    CommChannel,
    CommStatus,
    CommunicationLog,
    CommunicationRule,
    MessageTemplate,
)
from app.models.member import Member
from app.models.user import User
from app.schemas.communications import (
    CommunicationLogListResponse,
    CommunicationLogResponse,
    CommunicationRuleCreate,
    CommunicationRuleListResponse,
    CommunicationRuleResponse,
    CommunicationRuleUpdate,
    ManualSendRequest,
    ManualSendResponse,
    MessageTemplateCreate,
    MessageTemplateListResponse,
    MessageTemplateResponse,
    MessageTemplateUpdate,
)

router = APIRouter(prefix="/communications", tags=["Communications"])


# ── Helper: require gym_id ─────────────────────────────────────────────────────
def _require_gym_id(user: User) -> str:
    if not user.gym_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User is not associated with a gym",
        )
    return user.gym_id


# ════════════════════════════════════════════════════════════════════════════════
# RULES
# ════════════════════════════════════════════════════════════════════════════════

@router.get(
    "/rules",
    response_model=CommunicationRuleListResponse,
    summary="List communication rules (paginated)",
)
async def list_rules(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> CommunicationRuleListResponse:
    gym_id = _require_gym_id(current_user)

    count_stmt = select(func.count(CommunicationRule.id)).where(
        CommunicationRule.gym_id == gym_id
    )
    total = (await db.execute(count_stmt)).scalar_one() or 0

    stmt = (
        select(CommunicationRule)
        .where(CommunicationRule.gym_id == gym_id)
        .order_by(CommunicationRule.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    res = await db.execute(stmt)
    rules = res.scalars().all()

    return CommunicationRuleListResponse(
        items=[CommunicationRuleResponse.model_validate(r) for r in rules],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/rules",
    response_model=CommunicationRuleResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a communication rule",
)
async def create_rule(
    payload: CommunicationRuleCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> CommunicationRuleResponse:
    gym_id = _require_gym_id(current_user)

    rule = CommunicationRule(
        gym_id=gym_id,
        name=payload.name,
        trigger_type=payload.trigger_type,
        trigger_value=payload.trigger_value,
        channel=payload.channel,
        template_key=payload.template_key,
        is_active=payload.is_active,
    )
    db.add(rule)
    await db.commit()
    await db.refresh(rule)
    return CommunicationRuleResponse.model_validate(rule)


@router.put(
    "/rules/{rule_id}",
    response_model=CommunicationRuleResponse,
    summary="Update a communication rule",
)
async def update_rule(
    rule_id: str,
    payload: CommunicationRuleUpdate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> CommunicationRuleResponse:
    gym_id = _require_gym_id(current_user)

    stmt = select(CommunicationRule).where(
        CommunicationRule.id == rule_id, CommunicationRule.gym_id == gym_id
    )
    res = await db.execute(stmt)
    rule = res.scalar_one_or_none()
    if not rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Communication rule not found"
        )

    update_data = payload.model_dump(exclude_none=True)
    for field, value in update_data.items():
        setattr(rule, field, value)

    db.add(rule)
    await db.commit()
    await db.refresh(rule)
    return CommunicationRuleResponse.model_validate(rule)


@router.delete(
    "/rules/{rule_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a communication rule",
)
async def delete_rule(
    rule_id: str,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> None:
    gym_id = _require_gym_id(current_user)

    stmt = select(CommunicationRule).where(
        CommunicationRule.id == rule_id, CommunicationRule.gym_id == gym_id
    )
    res = await db.execute(stmt)
    rule = res.scalar_one_or_none()
    if not rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Communication rule not found"
        )

    await db.delete(rule)
    await db.commit()


# ════════════════════════════════════════════════════════════════════════════════
# TEMPLATES
# ════════════════════════════════════════════════════════════════════════════════

@router.get(
    "/templates",
    response_model=MessageTemplateListResponse,
    summary="List message templates (filter by key, language)",
)
async def list_templates(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    key: str | None = Query(default=None, description="Filter by template key"),
    language: str | None = Query(default=None, description="Filter by language code"),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> MessageTemplateListResponse:
    gym_id = _require_gym_id(current_user)

    base_filter = [MessageTemplate.gym_id == gym_id]
    if key:
        base_filter.append(MessageTemplate.key == key)
    if language:
        base_filter.append(MessageTemplate.language == language)

    count_stmt = select(func.count(MessageTemplate.id)).where(*base_filter)
    total = (await db.execute(count_stmt)).scalar_one() or 0

    stmt = (
        select(MessageTemplate)
        .where(*base_filter)
        .order_by(MessageTemplate.key, MessageTemplate.language)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    res = await db.execute(stmt)
    templates = res.scalars().all()

    return MessageTemplateListResponse(
        items=[MessageTemplateResponse.model_validate(t) for t in templates],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/templates",
    response_model=MessageTemplateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a message template",
)
async def create_template(
    payload: MessageTemplateCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> MessageTemplateResponse:
    gym_id = _require_gym_id(current_user)

    template = MessageTemplate(
        gym_id=gym_id,
        key=payload.key,
        language=payload.language,
        title=payload.title,
        body_template=payload.body_template,
    )
    db.add(template)
    await db.commit()
    await db.refresh(template)
    return MessageTemplateResponse.model_validate(template)


@router.put(
    "/templates/{template_id}",
    response_model=MessageTemplateResponse,
    summary="Update a message template",
)
async def update_template(
    template_id: str,
    payload: MessageTemplateUpdate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> MessageTemplateResponse:
    gym_id = _require_gym_id(current_user)

    stmt = select(MessageTemplate).where(
        MessageTemplate.id == template_id, MessageTemplate.gym_id == gym_id
    )
    res = await db.execute(stmt)
    template = res.scalar_one_or_none()
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Message template not found"
        )

    update_data = payload.model_dump(exclude_none=True)
    for field, value in update_data.items():
        setattr(template, field, value)

    db.add(template)
    await db.commit()
    await db.refresh(template)
    return MessageTemplateResponse.model_validate(template)


# ════════════════════════════════════════════════════════════════════════════════
# LOGS
# ════════════════════════════════════════════════════════════════════════════════

@router.get(
    "/logs",
    response_model=CommunicationLogListResponse,
    summary="Paginated communication delivery log",
)
async def list_logs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    channel: CommChannel | None = Query(default=None),
    status: CommStatus | None = Query(default=None, alias="status"),
    member_id: str | None = Query(default=None),
    from_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    to_date: str | None = Query(default=None, description="YYYY-MM-DD"),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> CommunicationLogListResponse:
    gym_id = _require_gym_id(current_user)

    filters = [CommunicationLog.gym_id == gym_id]
    if channel:
        filters.append(CommunicationLog.channel == channel)
    if status:
        filters.append(CommunicationLog.status == status)
    if member_id:
        filters.append(CommunicationLog.member_id == member_id)
    if from_date:
        try:
            fd = datetime.date.fromisoformat(from_date)
            filters.append(func.date(CommunicationLog.created_at) >= fd)
        except ValueError:
            pass
    if to_date:
        try:
            td = datetime.date.fromisoformat(to_date)
            filters.append(func.date(CommunicationLog.created_at) <= td)
        except ValueError:
            pass

    count_stmt = select(func.count(CommunicationLog.id)).where(*filters)
    total = (await db.execute(count_stmt)).scalar_one() or 0

    stmt = (
        select(CommunicationLog)
        .where(*filters)
        .order_by(CommunicationLog.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    res = await db.execute(stmt)
    logs = res.scalars().all()

    return CommunicationLogListResponse(
        items=[CommunicationLogResponse.model_validate(log) for log in logs],
        total=total,
        page=page,
        page_size=page_size,
    )


# ════════════════════════════════════════════════════════════════════════════════
# MANUAL SEND
# ════════════════════════════════════════════════════════════════════════════════

@router.post(
    "/send",
    response_model=ManualSendResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Manually queue a message to a member (stubbed — logs with status=pending)",
)
async def manual_send(
    payload: ManualSendRequest,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> ManualSendResponse:
    gym_id = _require_gym_id(current_user)

    # Validate member exists in this gym
    member_stmt = select(Member).where(
        Member.id == payload.member_id, Member.gym_id == gym_id
    )
    member = (await db.execute(member_stmt)).scalar_one_or_none()
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found in this gym",
        )

    # Look up the template (optional — log even if not found)
    template_stmt = select(MessageTemplate).where(
        MessageTemplate.gym_id == gym_id,
        MessageTemplate.key == payload.template_key,
        MessageTemplate.language == payload.language,
    )
    template = (await db.execute(template_stmt)).scalar_one_or_none()

    payload_snapshot = {
        "template_key": payload.template_key,
        "language": payload.language,
        "channel": payload.channel.value,
        "member_name": f"{member.first_name} {member.last_name}",
        "template_found": template is not None,
        "rendered_title": template.title if template else None,
        "rendered_body": template.body_template if template else None,
    }

    log = CommunicationLog(
        gym_id=gym_id,
        member_id=payload.member_id,
        rule_id=None,
        channel=payload.channel,
        status=CommStatus.PENDING,
        payload_snapshot=payload_snapshot,
        failure_reason=None,
    )
    db.add(log)
    await db.commit()
    await db.refresh(log)

    return ManualSendResponse(
        log_id=log.id,
        status=CommStatus.PENDING,
        message="Queued for delivery",
    )
