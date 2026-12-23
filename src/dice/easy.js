// Adapted from Woup’s 自动掷骰脚本 v3.1. No Tavern runtime or global state.
const SCRIPT_VERSION = '3.1';
const SUMMARY_LIMIT = 80;
const EXEMPT_ACTION_RULES = [
    {
        reason: '功法获取',
        pattern: /(获取|获得|得到|学习|参悟|挑选|查看|领取).{0,8}(功法|秘籍|术法|神通)|(功法|秘籍|术法|神通).{0,8}(获取|获得|得到|学习|参悟|挑选|查看|领取)/iu,
    },
    {
        reason: '奖励领取',
        pattern: /(领取|结算|获取|获得|得到).{0,8}(奖励|奖品|宝箱|礼包|结算)|(奖励|奖品|宝箱|礼包|结算).{0,8}(领取|获取|获得|得到)/iu,
    },
    {
        reason: '机缘获得',
        pattern: /(得到|获得|获取|触发|拾取|捡到).{0,8}(机缘|奇遇|传承|造化)|(机缘|奇遇|传承|造化).{0,8}(得到|获得|获取|触发|拾取|捡到)/iu,
    },
];

function normalizeText(text) {
    return String(text ?? '').replace(/\s+/g, ' ').trim();
}

function summarizeText(text) {
    const normalized = normalizeText(text);
    if (!normalized) {
        return '未能提取到最近一次用户行动，请结合 user_input 与当前剧情上下文继续判定。';
    }
    return normalized.length > SUMMARY_LIMIT ? `${normalized.slice(0, SUMMARY_LIMIT)}...` : normalized;
}

function getExemptReason(actionText) {
    const text = normalizeText(actionText);
    if (!text) {
        return '';
    }

    for (const rule of EXEMPT_ACTION_RULES) {
        if (rule.pattern.test(text)) {
            return rule.reason;
        }
    }

    return '';
}

function classifyIntent(actionText) {
    const text = normalizeText(actionText);
    if (!text) {
        return '未分类';
    }

    if (getExemptReason(text)) {
        return '免判定事务';
    }

    const rules = [
        { intent: '系统', pattern: /(抽取|抽卡|抽奖|开奖|签到|小卖部|系统|金手指|天命博弈|命运轮盘|轮盘)/iu },
        { intent: '战斗', pattern: /(攻击|出手|挥剑|挥刀|斩|杀|砍|轰|镇压|反击|斗法|迎战|偷袭|硬刚|格挡|闪避)/iu },
        { intent: '探索', pattern: /(探索|侦查|观察|搜查|寻找|追踪|潜入|赶路|搜集|采集|感知|查探|查看)/iu },
        { intent: '社交', pattern: /(交谈|谈判|劝说|请求|威胁|威慑|震慑|扯虎皮|欺瞒|安慰|解释|示好|表白|亲吻|拥抱|双修|调情|套话)/iu },
        { intent: '创造', pattern: /(炼丹|炼器|布阵|画符|锻造|制作|修复|烹饪|治疗|疗伤|炼制)/iu },
        { intent: '逃脱', pattern: /(逃|撤退|遁走|跑路|脱身|躲开|藏起来)/iu },
    ];

    for (const rule of rules) {
        if (rule.pattern.test(text)) {
            return rule.intent;
        }
    }

    return '未分类';
}

function resolveProtocolMode(intentType) {
    if (intentType === '免判定事务') {
        return 'no_check';
    }
    if (intentType === '系统' || intentType === '抽取系统') {
        return 'system_selection';
    }
    if (intentType === '社交') {
        return 'social_check';
    }
    if (intentType === '创造') {
        return 'craft_check';
    }
    if (intentType === '探索') {
        return 'exploration_check';
    }
    return 'adjudication';
}

function resolveRollBand(rollResult) {
    if (typeof rollResult !== 'number') return '不适用';
    if (rollResult >= 96) return '天命暴涨';
    if (rollResult >= 80) return '高位区间';
    if (rollResult >= 41) return '中位区间';
    if (rollResult >= 16) return '低位区间';
    return '极低区间';
}

export function easyRoll(actionText, generationType) {
    const exemptReason = getExemptReason(actionText);
    const intentType = exemptReason ? '免判定事务' : classifyIntent(actionText);
    const protocolMode = resolveProtocolMode(intentType);
    const triggerSource = generationType;
    const shouldBypass = Boolean(exemptReason);
    const rollResult = shouldBypass ? null : 100;

    return {
        rollResult,
        intentType,
        protocolMode,
        exemptReason,
        shouldBypass,
        actionSummary: summarizeText(actionText),
        generationType: generationType || 'unknown',
        triggerSource,
        rollBand: resolveRollBand(rollResult),
        rolledAt: new Date().toISOString(),
        scriptVersion: SCRIPT_VERSION,
    };
}

export function easyPrompt(context) {
    const lines = [
        '[自动掷骰上下文锁定]',
        `- 判定来源: ${context.triggerSource}`,
        `- 生成类型: ${context.generationType}`,
        `- 行动分类: ${context.intentType}`,
        `- 协议模式: ${context.protocolMode}`,
        `- 行动摘要: ${context.actionSummary}`,
    ];

    if (context.shouldBypass) {
        lines.push(`- 判定状态: 已豁免（${context.exemptReason}）`);
        lines.push('强制要求:');
        lines.push('1. 本次行为属于免判定事务，不触发任何判定骰，也不得沿用旧骰值。');
        lines.push('2. 获取功法、领取奖励、得到机缘等内容直接按当前剧情、系统规则或既有结算继续推进。');
        lines.push('3. 不得把本次免判定事务改写成战斗、探索、社交等需要额外掷骰的行为。');
        return lines.join('\n');
    }

    lines.splice(1, 0, `- 判定值: ${context.rollResult}`, `- 判定区间: ${context.rollBand}`);
    lines.push('强制要求:');
    lines.push('1. 本次回复必须与以上判定上下文保持一致，不得擅自重掷、补骰、改骰或忽略骰点。');
    lines.push('2. 若协议模式为 system_selection，则优先联动 [MudShooter的小卖部 -> 系统货架一览]，按当前判定值决定系统，不要把本次抽取写成普通战斗判定。');
    lines.push('3. 若协议模式不是 system_selection，则严格联动 <判定协议>，并在 CoT 中显式读取当前判定值、行动分类、协议模式与掷骰来源后再继续推演。');
    lines.push('4. 若最近一条用户消息与上下文存在歧义，可以校准动作描述，但不得修改已写入的判定值与协议模式。');
    return lines.join('\n');
}
