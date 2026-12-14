// Adapted from 苍玄界·天道全难度自适应因果裁决引擎 v7.7 for standalone saves.
const SCRIPT_VERSION = '7.7-ANTI-CHEAT-HARDCORE-ENGINE';
const SUMMARY_LIMIT = 100;

const REALM_ORDER = ['凡人', '炼体', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '人仙', '真仙', '太乙', '大罗', '天道', '超脱'];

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
    if (!normalized) return '玩家未输入具体文本，顺延当前情境自然发展。';
    return normalized.length > SUMMARY_LIMIT ? `${normalized.slice(0, SUMMARY_LIMIT)}...` : normalized;
}

function getRealmIndex(realmStr) {
    const str = String(realmStr || '凡人');
    for (let i = REALM_ORDER.length - 1; i >= 0; i--) {
        if (str.includes(REALM_ORDER[i])) return i;
    }
    return 0;
}

function checkPlayerPrestige(vars) {
    const userRealmStr = String((vars.用户面板?.修为境界 ?? '凡人'));
    const userRealmIdx = getRealmIndex(userRealmStr);
    const presentChars = (vars.在场人物 ?? {}) || {};
    const charPanel = (vars.角色面板 ?? {}) || {};

    // 唯有大能【此时此刻就在当面（在场人物）】且好感度 >= 60，才具备现场物理威慑！
    // 绝不再因为远在千里之外的云纤纤/林微月初始好感高就全局免除挑衅！
    const topBackers = ['涂山鸾', '涂山玉', '顾清霜', '苏青檀', '云纤纤', '邵神韵', '夜千泷', '敖凝霜', '姬皓月', '冷若曦', '凝霜画', '绯烟', '梦涵', '裴清婉', '古月阴荒'];
    let presentBackerName = '';

    for (const name of topBackers) {
        const isPresent = Object.prototype.hasOwnProperty.call(presentChars, name);
        if (!isPresent) continue;
        const fav = Number(charPanel[name]?.好感度 ?? 0);
        const charRealmIdx = getRealmIndex(charPanel[name]?.境界 || '');
        // 需在场、好感>=60、且该靠山当前未被封印为凡人/残魂
        if (fav >= 60 && charRealmIdx >= 5) {
            presentBackerName = name;
            break;
        }
    }

    // 检查在场敌对实体中是否有比玩家更高的存在（排除友方/高好感/纯旁观角色）
    let maxEnemyRealmIdx = 0;
    for (const [npcName, npcData] of Object.entries(presentChars)) {
        if (npcName.startsWith('$')) continue;
        const fav = Number(charPanel[npcName]?.好感度 ?? 0);
        const attitude = String(npcData?.对玩家态度 || '');
        const status = String(npcData?.当前状态 || '');
        const threat = String(npcData?.威胁等级 || '');
        if (fav >= 50 || /(友善|善意|救命|恩人|同伴|道侣|倾心|亲密|护持)/.test(attitude)) continue;
        const isHostile = /(敌|杀|夺|猎物|玩物|清算|追杀|算计|利用|蔑视|威压)/.test(attitude) ||
            (/(高|致死|极高)/.test(threat) && attitude !== '无' && attitude !== '中立' && attitude !== '未知' && !/(专心修行|旁观|平淡|沉睡)/.test(status));
        if (isHostile) {
            const pRealmIdx = getRealmIndex(charPanel[npcName]?.境界 || threat);
            if (pRealmIdx > maxEnemyRealmIdx) maxEnemyRealmIdx = pRealmIdx;
        }
    }

    return {
        userRealmIdx,
        isHighTier: userRealmIdx >= 4, // 元婴及以上
        isSupreme: userRealmIdx >= 7,  // 合体及以上
        hasPresentBacker: Boolean(presentBackerName),
        presentBackerName,
        isOutclassed: maxEnemyRealmIdx >= userRealmIdx + 2, // 存在跨两阶强敌在场
    };
}

// 检测玩家当前弱点与怀璧其罪状态（供真实/恶仙难度使用）
function scanPlayerVulnerability(vars) {
    const hp = Number((vars.用户面板?.生命 ?? 100));
    const mp = Number((vars.用户面板?.灵力 ?? 100));
    const statusList = (vars.用户面板?.当前状态 ?? []);
    const statusStr = JSON.stringify(statusList);
    const itemsStr = JSON.stringify((vars.用户面板?.持有物品 ?? {})) + JSON.stringify((vars.用户面板?.法宝 ?? {})) + JSON.stringify((vars.蛊 ?? {}));

    const isCriticallyDying = hp <= 15;
    const isWeak = hp <= 45 || mp <= 20 || /(尽废|寸断|枯竭|重伤|濒死|破碎|噬心|入髓)/.test(statusStr);
    const hasExposedWealth = /(天阶|仙阶|神品|先天秘宝|药神令|仙蛊|本源珠|春秋蝉|宿命蛊|偷天蛊|至尊仙胎蛊)/.test(itemsStr);

    return { hp, mp, isCriticallyDying, isWeak, hasExposedWealth, statusStr };
}

// 区分当前在场的【受制/共生可装乖同伴】与【自由身恶仙】（防止高难度把受制者强写成无脑自杀狂）
function scanPresentNpcLeverage(vars) {
    const presentChars = (vars.在场人物 ?? {}) || {};
    const charPanel = (vars.角色面板 ?? {}) || {};
    const subduedAllies = [];
    const freeSchemers = [];
    const subdueRegex = /(剑印|奴印|魂印|禁制|控魂|受制|受控|臣服|屈服|认怂|装乖|命门|挟制|押质|共生)/;

    for (const [npcName, pInfo] of Object.entries(presentChars)) {
        if (!npcName || npcName === '无' || npcName.startsWith('$')) continue;
        const cInfo = charPanel[npcName] || {};
        const fav = Number(cInfo?.好感度 ?? 0);
        if (fav >= 90) continue;
        const tagStr = JSON.stringify(pInfo || {}) + JSON.stringify(cInfo || {});
        if (subdueRegex.test(tagStr)) {
            subduedAllies.push(npcName);
        } else {
            freeSchemers.push(npcName);
        }
    }
    return { subduedAllies, freeSchemers };
}

function getExemptReason(actionText) {
    const text = normalizeText(actionText);
    if (!text) return '';
    for (const rule of EXEMPT_ACTION_RULES) {
        if (rule.pattern.test(text)) return rule.reason;
    }
    return '';
}

function classifyIntent(actionText) {
    const text = normalizeText(actionText);
    if (!text) return '探索';

    // 优先识别系统抽取、修炼突破、显式战斗，避免被免判定词（如“参悟功法突破”“抽取系统获取奖励”）误拦截
    if (/(抽取|抽卡|抽奖|开奖|激活系统|绑定系统|觉醒.{0,6}系统|命运轮盘|万象轮盘)/iu.test(text)) return '系统';
    if (/(修炼|闭关|打坐|突破|冲击境界|运转周天|炼化灵气|感悟大道)/iu.test(text)) return '修炼';
    if (/(攻击|出手|挥剑|拔剑|拔刀|击杀|斩杀|砍杀|刺瞎|刺向|刺穿|直刺|劈向|斩向|剑气|剑影|轰击|镇压|反击|斗法|迎战|迎击|交锋|厮杀|偷袭|硬刚|强抢|夺宝)/iu.test(text)) return '战斗';
    if (getExemptReason(text)) return '免判定事务';

    const rules = [
        { intent: '战斗', pattern: /(攻击|出手|挥剑|拔剑|拔刀|击杀|斩杀|砍杀|轰击|镇压|反击|斗法|迎战|偷袭|硬刚|格挡|闪避|施法|出招|灭杀|废掉|重创|格杀|决斗|搏杀|一拳|一掌|一剑)/gi, weight: 2.0 },
        { intent: '逃脱', pattern: /(逃脱|撤退|遁走|遁往|遁入|远遁|传送|突围|脱身|抽身|跑路|逃跑|躲开|闪躲|藏起来|隐蔽|后退|拉开距离|逃遁|跳崖|跳海)/gi, weight: 1.8 },
        { intent: '创造', pattern: /(炼丹|炼器|布阵|画符|锻造|制作|修复|烹饪|治疗|疗伤|炼制|包扎|解毒|祛毒)/gi, weight: 1.5 },
        { intent: '探索', pattern: /(逛街|坊市|集市|酒楼|拍卖|宗门任务|事务堂|外派|历练|秘境|探索|侦查|观察|搜查|寻找|追踪|潜入|赶路|搜集|采集|感知|查探|查看|打量|环顾|前往|走去)/gi, weight: 1.3 },
        { intent: '社交', pattern: /(交谈|说话|聊天|谈判|劝说|请求|安慰|解释|示好|表白|亲吻|拥抱|调情|套话|询问|回答|质问|安抚|挑逗|打招呼|微笑|对视|双修|侍奉|答应|拒绝|开口)/gi, weight: 1.2 },
    ];

    let bestIntent = '社交';
    let maxScore = 0;
    for (const rule of rules) {
        const matches = text.match(rule.pattern);
        if (matches) {
            const score = matches.length * rule.weight;
            if (score > maxScore) {
                maxScore = score;
                bestIntent = rule.intent;
            }
        }
    }
    return bestIntent;
}

// 检测玩家行动是否属于“圣母轻信”、“黑森林生存及格线(+0)”或“高阶布局待核验”
function evaluateActionMindset(actionText) {
    const text = normalizeText(actionText);
    const highScheme = /(祸水东引|借刀杀人|驱虎吞狼|将计就计|卖个破绽|诱敌深入|引爆.{0,4}阵|连环杀局|假死脱身|以身作饵)/u.test(text);
    const cautiousRoutine = /(?<![不没未无别莫休难勿]|毫无|毫不|并未|并无|没有|绝不|不去|不去做|不设|不加|没设|未设|未作|未曾|不予|不会)(试毒|验毒|银针|神识探查|探查|查验|戒备|防备|留一手|留后手|补刀|搜魂|毁尸灭迹|挫骨扬灰|斩草除根)/u.test(text)
        || /(假装|佯装|假意|虚与委蛇|藏拙|偷袭|背刺|下毒|种蛊|子母蛊|追踪|定位|放长线|钓鱼|布阵|布.{0,3}阵|禁制|护阵)/u.test(text);
    const isHighScheme = highScheme;
    const isCautious = cautiousRoutine && !isHighScheme;
    const rawNaive = /(?<![不没未别莫休难勿]|不会|绝不|怎会|怎能)(毫无防备|直接喝|直接吞|全盘托出|相信她|相信他|饶你一命|放他走|放她走|不补刀|原地打坐)/u.test(text);
    const isNaive = rawNaive && !cautiousRoutine && !highScheme;
    return { isNaive, isCautious, isHighScheme };
}

// 检测玩家是否在输入中主动碎裂/燃血催动唯一天阶《药神令》求救
function checkActiveYaoshenShatter(actionText, vars) {
    const text = normalizeText(actionText);
    const items = (vars.用户面板?.持有物品 ?? {}) || {};
    const token = items['药神令'];
    const hasToken = token !== undefined && token !== null && (typeof token !== 'object' ? Boolean(token) : Number(token.数量 ?? 1) > 0);
    if (!hasToken) return false;
    return /(捏碎|掐碎|震碎|碎裂|摧毁|打碎|引燃|燃血催动|激发).{0,8}药神令|药神令.{0,8}(捏碎|掐碎|震碎|碎裂|摧毁|求救|救命|护命)/u.test(text);
}

// 反单轮打包 4~5 件高耗时大事（每轮最多落实 1~2 项核心动作）
function countBundledActions(actionText) {
    const text = normalizeText(actionText);
    const actionGroups = [
        { label: '战斗攻伐', pattern: /(攻击|出手|挥剑|击杀|斩杀|反杀|灭杀|镇压|重创|迎战|轰击|斗法|偷袭|反击|格杀)/u },
        { label: '疗伤排毒', pattern: /(疗伤|治疗|解毒|祛毒|压制毒|稳固神魂|调息|恢复伤势|服丹)/u },
        { label: '商城兑换', pattern: /(商城|兑换|购买|系统点数|买下|换取)/u },
        { label: '炼化布阵', pattern: /(炼化|炼蛊|合炼|布阵|布置.{0,4}阵|设下陷阱|刻画禁制|祭炼)/u },
        { label: '修炼破境', pattern: /(修炼|闭关|打坐|突破|冲击境界|参悟)/u },
        { label: '逃遁转移', pattern: /(逃脱|遁走|遁往|遁入|远遁|传送|突围|跑路|撤退)/u },
        { label: '拷问控魂', pattern: /(搜魂|种印|种蛊|审讯|逼问|奴役|控魂)/u },
    ];
    const categories = [];
    for (const group of actionGroups) {
        if (group.pattern.test(text)) categories.push(group.label);
    }
    return { count: categories.length, categories };
}

function resolveProtocolMode(intentType) {
    switch (intentType) {
        case '免判定事务': return 'no_check';
        case '系统': return 'system_selection';
        case '修炼': return 'cultivation_check';
        case '社交': return 'social_check';
        case '创造': return 'craft_check';
        case '探索': return 'exploration_check';
        default: return 'adjudication';
    }
}

// 玩家与 NPC 完全同标尺四档：1~15 大失败(15%) | 16~50 失败(35%) | 51~95 成功(45%) | 96~100 大成功(5%)
function resolveFairTier(roll) {
    if (typeof roll !== 'number') return { tier: '免检', band: '免检豁免' };
    if (roll <= 15) return { tier: '大失败', band: '大失败(1-15·严重失误/反噬破绽)' };
    if (roll <= 50) return { tier: '失败', band: '失败(16-50·发挥失常/低位受阻)' };
    if (roll <= 95) return { tier: '成功', band: '成功(51-95·正常至出色发挥)' };
    return { tier: '大成功', band: '大成功(96-100·极限神来之笔/唯一可豁免常理)' };
}

function resolveRollBand(rollResult, diff) {
    if (typeof rollResult !== 'number') return '免检豁免';
    if (diff === 'easy') return '天命护航(必定顺遂)';
    return resolveFairTier(rollResult).band;
}

// ========================================================================
// 3. 硬核完全公平档：同标尺 + 双方点数正面拼点对比裁定
// ========================================================================
function resolveContestedOutcome(rollResult, npcRoll, diff, intentType, npcLeverage) {
    if (typeof npcRoll !== 'number') {
        return {
            outcome: '无主动对抗',
            npcTier: '免投',
            clashWinner: 'none',
            clashSummary: '单方检定(无对手)',
            clashMargin: 0,
            desc: '按玩家个人同标尺骰点、客观境界法则与在场设定独立演进',
        };
    }

    const nTier = resolveFairTier(npcRoll).tier;
    const margin = typeof rollResult === 'number' ? (rollResult - npcRoll) : 0;


    const p = typeof rollResult === 'number' ? rollResult : 50;
    const isSubtle = !['战斗', '逃脱'].includes(intentType);
    const subduedOnly = Boolean(diff === 'evil' && npcLeverage && npcLeverage.subduedAllies.length > 0 && npcLeverage.freeSchemers.length === 0);
    const hasSubdued = Boolean(diff === 'evil' && npcLeverage && npcLeverage.subduedAllies.length > 0);

    // A. 玩家点数高于 NPC（无论绝对高低，拼点皆判玩家胜出）
    if (p > npcRoll) {
        if (p >= 96 || npcRoll <= 15) {
            return {
                outcome: '大失败',
                npcTier: nTier,
                clashWinner: 'player',
                clashSummary: '玩家大胜',
                clashMargin: margin,
                desc: diff === 'evil'
                    ? '【拼点碾压】玩家点数高出对方且己方爆发大成功或对方大失败！在合理境界差内必须让玩家痛快大胜（反杀下套者、黑吃黑重创强敌、夺取重宝或强夺绝对主导权），严禁强行吞掉战果！'
                    : '【拼点碾压】玩家大幅压过敌方且己方爆发或对手失误，攻防大占上风并收获丰厚主动权',
            };
        }
        if (p >= 51) {
            return {
                outcome: '失败',
                npcTier: nTier,
                clashWinner: 'player',
                clashSummary: '玩家胜',
                clashMargin: margin,
                desc: isSubtle
                    ? '【拼点胜出】玩家(' + p + ')正面压过对方(' + npcRoll + ')，识破试探或牢牢压制对方话语权，敌方阴谋落空'
                    : '【拼点胜出】玩家(' + p + ')在正面交锋中压过敌方(' + npcRoll + ')，招式占优或成功脱险破局',
            };
        }
        return {
            outcome: '失败',
            npcTier: nTier,
            clashWinner: 'player',
            clashSummary: '玩家险胜',
            clashMargin: margin,
            desc: '【低位拼点险胜】双方虽均处于失败发挥区间，但玩家(' + p + ')实打实高过对方(' + npcRoll + ')！对手比你更失常先露破绽，玩家惊险压过一头占得微弱先机或顺利顶住危机，严禁反写成玩家落败！',
        };
    }

    // B. NPC 点数高于玩家（哪怕同在 <= 50 失败区间，如 26 vs 35，也是 NPC 赢！）
    if (npcRoll > p) {
        const isCritWin = (npcRoll >= 96) || (p <= 15 && npcRoll >= 51);
        const isSolidWin = !isCritWin && (npcRoll >= 51 || p <= 15);
        const summary = isCritWin ? 'NPC大胜' : (isSolidWin ? 'NPC胜' : 'NPC险胜');
        const outcome = isCritWin ? '大成功' : '成功';

        if (diff === 'evil') {
            if (isCritWin) {
                if (isSubtle && subduedOnly) {
                    return {
                        outcome,
                        npcTier: nTier,
                        clashWinner: 'npc',
                        clashSummary: summary,
                        clashMargin: margin,
                        desc: '外部死局或秘境凶兆突发压制，或受制同伴以极高明演技/求生直觉在危机中为自己抢下喘息筹码与避祸生路（严禁让已种印认怂同伴弱智自爆抹毒找死）',
                    };
                }
                if (isSubtle) {
                    return {
                        outcome,
                        npcTier: nTier,
                        clashWinner: 'npc',
                        clashSummary: summary,
                        clashMargin: margin,
                        desc: '【NPC拼点大胜】对方(' + npcRoll + ')大幅压过玩家(' + p + ')！外部强敌/隐秘猎杀者或处于安全窗口的自由身恶仙达成高烈度压制与既成事实落子（若目标已被种印受制或连遭威慑，仍须先保命而不强迫自杀反扑）',
                    };
                }
                return {
                    outcome,
                    npcTier: nTier,
                    clashWinner: 'npc',
                    clashSummary: summary,
                    clashMargin: margin,
                    desc: '【敌方拼点大胜】外部敌对强敌/阵法杀机(' + npcRoll + ')全面碾压玩家(' + p + ')！达成沉重创伤或逼入绝境，无同阶保命底牌直接触发恶仙终局！（本高骰优先归属外部主敌，不强迫已受制同伴同期送死背刺）',
                };
            }

            // NPC胜 / NPC险胜 (outcome === '成功')
            if (isSubtle) {
                if (subduedOnly) {
                    return {
                        outcome,
                        npcTier: nTier,
                        clashWinner: 'npc',
                        clashSummary: summary,
                        clashMargin: margin,
                        desc: summary === 'NPC险胜'
                            ? '【NPC低位险胜】外部微压逼近，或受制同伴(' + npcRoll + ')临场反应略胜玩家(' + p + ')一筹，在合规边界内勉强扳回半步话语权/保住些许颜面（已被禁制挟制或连遭威慑者严禁自爆抹毒）'
                            : '【NPC拼点胜出】外部环境压力加深，或受制同伴(' + npcRoll + ')以老道演技胜过玩家(' + p + ')一筹、敏锐示警并借势讨要微末喘息筹码（严禁让已种印受制同伴自爆抹毒找死）',
                    };
                }
                if (summary === 'NPC险胜') {
                    return {
                        outcome,
                        npcTier: nTier,
                        clashWinner: 'npc',
                        clashSummary: summary,
                        clashMargin: margin,
                        desc: '【NPC低位拼点险胜】双方皆有发挥瑕疵但对方(' + npcRoll + ')比玩家(' + p + ')更稳一筹！外部险象逼近或自由身恶仙顺势套出些许话头、占得微弱上风并留下轻微隐患（已被禁制挟制之同伴除外，仍须优先装乖保命）',
                    };
                }
                return {
                    outcome,
                    npcTier: nTier,
                    clashWinner: 'npc',
                    clashSummary: summary,
                    clashMargin: margin,
                    desc: hasSubdued
                        ? '【NPC拼点胜出】对方(' + npcRoll + ')胜过玩家(' + p + ')！若为外部敌人/残阵则扎实生效，若为自由身算计者且安全有利可悄然落子（已受制同伴仍以装乖保命为先，严禁双倍逼其自爆）'
                        : '【NPC拼点胜出】对方(' + npcRoll + ')胜过玩家(' + p + ')！若为外部敌人/环境杀机则扎实兑现威胁，若为自由身恶仙且存在安全收益则表面春风化雨暗中落子（旁白严禁剧透；若对方刚遭威慑占不到便宜，可权衡利弊暂时蛰伏）',
                };
            }

            return {
                outcome,
                npcTier: nTier,
                clashWinner: 'npc',
                clashSummary: summary,
                clashMargin: margin,
                desc: summary === 'NPC险胜'
                    ? '【敌方低位拼点险胜】双方交手各有失误，但敌方(' + npcRoll + ')高过玩家(' + p + ')！玩家动作出现小破绽导致小挫、被震退吃亏或略损气血（本骰优先归属外部敌怪/陷阱，不强迫已受制同伴同期送死背刺）'
                    : '【敌方拼点胜出】敌方主攻杀招/环境杀机(' + npcRoll + ')正面压过玩家(' + p + ')！玩家必须承受符合境界差的真实创伤与状态恶化（本骰优先归属外部敌怪/陷阱，不强迫已受制服软同伴同期送死背刺）',
            };
        }

        // hard / realistic
        if (isCritWin) {
            return {
                outcome,
                npcTier: nTier,
                clashWinner: 'npc',
                clashSummary: summary,
                clashMargin: margin,
                desc: '【敌方拼点大胜】敌方(' + npcRoll + ')全面压倒玩家(' + p + ')，达成完美碾压并追加重创（摧垮真罡/剧毒/夺宝），符合即死红线立即执行死档处决！',
            };
        }
        return {
            outcome,
            npcTier: nTier,
            clashWinner: 'npc',
            clashSummary: summary,
            clashMargin: margin,
            desc: summary === 'NPC险胜'
                ? '【敌方低位险胜】双方均发挥失常但敌方(' + npcRoll + ')略高过玩家(' + p + ')，玩家微落下方承受轻挫或消耗，严禁放水写成玩家稳赢'
                : '【敌方拼点胜出】敌方(' + npcRoll + ')正面胜过玩家(' + p + ')，招式或压制生效，玩家必须实打实承受符合境界差的伤势与恶果，严禁放水！',
        };
    }

    // C. 同点平局
    return {
        outcome: '平局',
        npcTier: nTier,
        clashWinner: 'tie',
        clashSummary: '平局僵持',
        clashMargin: 0,
        desc: '【同点平局僵持】玩家(' + p + ')与对手(' + npcRoll + ')点数完全持平，双方互有忌惮或势均力敌，按既有实力差与场地条件推演胶着对峙',
    };
}

// ========================================================================
// 4. 按难度与真实处境生成动态世界事件（彻底剔除低境界无脑吹捧）
// ========================================================================
function buildDynamicWorldEvents(vars, actionText, intentType, rollResult, diff, prestige, vuln, npcLeverage) {
    if (Math.random() > 0.35) return '';
    if (intentType === '战斗' || intentType === '系统') return '';

    const sceneType = String((vars.世界定位?.场景类型 ?? ''));
    const curScene = String((vars.世界定位?.当前场景 ?? ''));

    if (diff === 'evil') {
        const subduedOnly = Boolean(npcLeverage && npcLeverage.subduedAllies.length > 0 && npcLeverage.freeSchemers.length === 0);
        if (vuln.isWeak) {
            if (subduedOnly) {
                return `🧠 **【受制同行者生存核算】**：玩家当前气血/灵力虚弱，外围死敌与环境险境仍虎视眈眈；在场受制同伴（${npcLeverage.subduedAllies.join('、')}）因命脉受制或同命共生，必优先权衡“禁制反噬与共赴黄泉风险”，选择识时务装乖协力求生，严禁弱智自爆算计。`;
            }
            return `🩸 **【黑森林动态事件·趁病索命】**：玩家当前气血/灵力虚弱，外围强敌或未受制的自由身恶仙已嗅到血腥味，正借着嘘寒问暖或地形死角合拢杀网（已被禁制挟制且无逃生把握之同伴除外，受制者仍以保命装乖为先）。`;
        }
        if (sceneType === '城镇' || /(街|市|坊|酒楼|拍卖)/.test(actionText + curScene)) {
            return `🏮 **【黑森林坊市暗流】**：财不露白！坊市掌柜或邻座散修表面笑脸迎人，实则正以神识估量玩家身上的物件价值，准备暗中捏碎传音符招呼截道同伙。`;
        }
        return `🕸️ **【恶仙暗流推进】**：平静的表面下，自由身恶仙正根据利害账本悄然推进“投饵/驱策/收网”计划（若对方已被种印受制或连遭威慑，则转向蛰伏保命与务实配合，不搞无脑自杀）。`;
    }

    if (diff === 'realistic') {
        if (vuln.isWeak && !prestige.hasPresentBacker) {
            return `⚠️ **【真实修仙生态·弱肉强食】**：玩家当前身负创伤/虚弱且无强者贴身护持，伤势与毒素正在持续恶化，周遭不怀好意的目光逐渐增多。`;
        }
    }

    if (sceneType === '宗门') {
        if (prestige.isHighTier || prestige.hasPresentBacker) {
            return `🏛️ **【宗门生态提示】**：鉴于玩家当前显露的修为或身旁在场的【${prestige.presentBackerName || '高阶强者'}】威慑，在场低阶弟子不敢造次。可自然穿插宗门外派任务或秘境风声。`;
        }
        return `🏛️ **【底层宗门生态】**：玩家当前修为低微且无靠山在侧，外门资源争夺残酷，执事与高阶同门态度冷漠势利，一切资源皆需凭实力或算计争渡。`;
    }

    return '';
}

export function adaptiveRoll(actionText, generationType, diff, vars) {
    const intentType = classifyIntent(actionText);
    const shouldBypass = intentType === '免判定事务';
    const exemptReason = shouldBypass ? getExemptReason(actionText) : '';
    const protocolMode = resolveProtocolMode(intentType);
    const triggerSource = generationType;
    const prestige = checkPlayerPrestige(vars);
    const vuln = scanPlayerVulnerability(vars);
    const npcLeverage = scanPresentNpcLeverage(vars);
    const mindset = evaluateActionMindset(actionText);
    const bundledActions = countBundledActions(actionText);
    const yaoshenShatter = checkActiveYaoshenShatter(actionText, vars);

    const rollResult = shouldBypass ? null : Math.floor(Math.random() * 100) + 1;

    // 真实/恶仙难度下，非系统抽取场景按需投掷对手/环境对抗骰，与玩家同标尺正面拼点！
    const shouldRollNpc = !shouldBypass && intentType !== '系统' && (
        ['战斗', '逃脱'].includes(intentType) ||
        diff === 'evil' ||
        (diff === 'realistic' && (prestige.isOutclassed || vuln.isWeak))
    );
    const npcRoll = shouldRollNpc ? (Math.floor(Math.random() * 100) + 1) : null;
    const playerTier = resolveFairTier(rollResult).tier;
    const npcEval = resolveContestedOutcome(rollResult, npcRoll, diff, intentType, npcLeverage);

    const dynamicEventDirective = buildDynamicWorldEvents(vars, actionText, intentType, rollResult, diff, prestige, vuln, npcLeverage);

    return {
        diff,
        hardReality: true,
        rollResult,
        playerTier,
        intentType,
        protocolMode,
        exemptReason,
        shouldBypass,
        npcRoll,
        npcTier: npcEval.npcTier,
        npcOutcome: npcEval.outcome,
        clashWinner: npcEval.clashWinner,
        clashSummary: npcEval.clashSummary,
        clashMargin: npcEval.clashMargin,
        npcDesc: npcEval.desc,
        prestige,
        vuln,
        npcLeverage,
        mindset,
        bundledActions,
        yaoshenShatter,
        actionSummary: summarizeText(actionText),
        dynamicEventDirective,
        generationType: generationType || 'normal',
        triggerSource,
        rollBand: resolveRollBand(rollResult, diff),
        rolledAt: new Date().toLocaleTimeString(),
        scriptVersion: SCRIPT_VERSION,
    };
}

// ========================================================================
// 5. 构建与各大难度 100% 严丝合缝的底层注入指令
// ========================================================================
export function adaptivePrompt(ctx) {
    const diffNameMap = {
        easy: '🌸 简单难度（宝宝模式·天命护航）',
        hard: '⚔️ 困难难度（去中心化·战术博弈）',
        realistic: '💀 真实修仙难度（硬核法则·即死轮回）',
        evil: '🩸 全员恶仙难度（黑暗森林·画皮背刺）',
    };

    const lines = [
        `### ⚡ [天道因果裁决引擎 v7.7 · 当前激活难度：${diffNameMap[ctx.diff] || ctx.diff}]`,
        `- **玩家本轮行动**: "${ctx.actionSummary}"`,
        `- **行动分类 (dice.intentType)**: 【${ctx.intentType}】 | **协议模式**: 【${ctx.protocolMode}】`,
    ];

    if (ctx.shouldBypass) {
        lines.push(`- **玩家判定值 (dice.rollResult)**: 已豁免（原因：${ctx.exemptReason}）`);
        lines.push('本轮不投玩家或对手骰，不得沿用旧骰点。');
        return lines.join('\n');
    } else {
        lines.push(`- **玩家骰点 (dice.rollResult)**: 【 ${ctx.rollResult} 点 · ${ctx.playerTier} 】 (${ctx.rollBand})`);
        if (ctx.npcRoll !== null) {
            const marginTag = ctx.clashMargin === 0 ? '平' : `差${ctx.clashMargin > 0 ? '+' : ''}${ctx.clashMargin}`;
            lines.push(`- **NPC/对手骰点 (dice.npcRoll)**: 【 ${ctx.npcRoll} 点 · ${ctx.npcTier} 】 | 对抗结果：【 ${ctx.npcOutcome} 】`);
            lines.push(`- **双方同标尺拼点结论**: 玩家 【 ${ctx.rollResult}点·${ctx.playerTier} 】 vs NPC/对手 【 ${ctx.npcRoll}点·${ctx.npcTier} 】 ➔ 【 ${ctx.clashSummary} (${marginTag}) 】（${ctx.npcDesc}）`);
        }
    }

    lines.push('');

    // --------------------------------------------------------------------
    // A. 【合理性一票否决律】（当开启合理性，或处于困难/真实/恶仙难度时强制生效）
    // --------------------------------------------------------------------
    if (ctx.hardReality && ctx.diff !== 'easy') {
        lines.push('#### ⚖️ 【硬核修仙合理性与一票否决铁律（最高优先级）】');
        lines.push('1. **合理性一票否决权（防高骰点崩坏）**：骰点仅代表发挥浮动，绝非心愿单！若玩家的企图跨越2个大境界（Δ>=2.0，如炼体/筑基对元婴/合体出手或强逃）、违背能量守恒或伤势逻辑，**只要原始骰点 < 96（非大成功），高点数立即作废，强制一票否决判定为【法则性绝对失败/反震重创】！** 哪怕掷出 96+ 大成功，也仅代表“绝境下借力遁走或引动禁制的一线生机”，绝不允许低阶反杀高阶大能！');
        lines.push('2. **剥夺结果定义权与零讨好**：玩家输入仅代表“尝试发起的企图”。严禁为了迎合玩家或高点数，暗中给敌对大能安排“突然愣神、心软放水、机械降神救场、只打晕不补刀”等降智保活操作！');
        lines.push('3. **物理视界隔离**：远在异地的高好感角色无法对当前场景产生任何威慑；潜伏卧底角色（如苏媚儿）的真实身份严禁在旁白中开全知视角剧透，亦严禁无关NPC未卜先知。');
    }

    // --------------------------------------------------------------------
    // B. 四大难度专属执行准则
    // --------------------------------------------------------------------
    if (ctx.diff === 'hard') {
        lines.push('#### ⚔️ 【困难难度执行准则】');
        lines.push('- 严格核算境界差 Δ 与基础 DC（同阶60 / 越阶75~110+）及伤势负修正。修正后总值 < DC 即为失败，必须实打实扣除生机、灵力或损毁法宝。');
        lines.push('- 敌对修士具备成熟战术智商，优先针对玩家的弱点（如经脉寸断、寒毒、情蛊）攻伐，占优必追击补刀。');
    } else if (ctx.diff === 'realistic') {
        lines.push('#### 💀 【真实修仙难度 · 铁血轮回与即死红线】');
        if (ctx.vuln.isCriticallyDying) {
            lines.push(`- 🚨 **【濒死红线警报（当前生命: ${ctx.vuln.hp} <= 15）】**：玩家已油尽灯枯！本轮若遭受任何实质攻击，或未在当回合内服下对症解药/抽取系统续命，**无视骰点，本轮必须直接执行三幕式死档处决，输出【命轨终绝·轮回覆灭】并将生命置为0！**`);
        }
        if (ctx.prestige.isOutclassed) {
            lines.push(`- 🚨 **【越级死线警报】**：当前在场存在高出玩家2个大境界以上的绝对强敌！若玩家在本轮出言不逊、挑衅、拒绝命令或强行反抗失败，高阶修士将如碾死臭虫般直接将其抹杀，绝不废话留活口！`);
        }
        lines.push('- **反锁血死律**：当死局成立（生命归零 / 越两阶狂妄作死 / 失去利用价值被灭口 / 无同阶防御仙宝硬接NPC【大成功】杀招）时，任何“留活口关押、打晕带走”均视为系统严重违规，必须当回合直接写死完结本局！');
    } else if (ctx.diff === 'evil') {
        lines.push('#### 🩸 【全员恶仙难度 · 黑暗森林与独立智商博弈铁律】');
        lines.push('- **全员画皮利己**：无善无义，正道吃人更甚魔道！好感度 < 90 的自由身NPC（专属失忆纯良保护期角色除外）皆按【过往教训 × 受制风险 × 境界收益】高智商博弈；越动杀心越要春风化雨，投真饵亦必藏钩。');
        lines.push('- **NPC独立生存智商与识时务装乖律（反弱智硬算计）**：恶仙是极度惜命的利己人精，绝非没有记忆的自杀狂犬！凡已被 {{user}} 多次识破暗手并当场威慑、被种下魂印/剑印/毒蛊受制、或在同生共死险境中离了 {{user}} 自己也必死无疑的 NPC，当前最高优先级立刻切为【识时务装乖保命】——停手配合、交真情报自救、先消弭 {{user}} 杀意，禁在讨饶同时继续搞会被一巴掌拍死的低智小动作！若同场有外部强敌/险阵，高 NPC 骰优先兑现外部险境压力，严禁硬塞给已服软的受制同伴！');
        lines.push('- **先斩后奏与反开天眼**：自由身恶仙若具备安全收益而下毒或落子，须“先斩后奏”仅写隐晦物理微澜，**绝不在旁白剧透恶意**；若玩家未主动防备则默认中招。');
        lines.push('- **同标尺硬核拼点（1~15大失败 / 16~50失败 / 51~95成功 / 96~100大成功，全凭拼点与博弈说话）**：双方采用同一套四档标尺且**直接比较【玩家点数 vs NPC点数】定胜负**！凡同阶争锋与普通话术社交，**严格按拼点高低裁定**——玩家高于NPC（含同在16~50但 45 vs 35 的【玩家险胜】、51~95稳胜、96~100或对手1~15大失败的【玩家大胜】）必须让玩家实打实压过对手拿战果，严禁为了“显得难”吞掉战果；反之 NPC 高于玩家（含 26 vs 35 的【NPC险胜】、稳胜或大胜）必须在 JSONPatch 实打实落挫败/扣血/损物或暗算入体，严禁在普通嘴炮社交时乱叠战斗血脉功法篡改 26 vs 35 的拼点输赢！跨境界战斗须计入真实境界差，跨2大境界正面硬刚且玩家原始骰 < 96 时仍受【合理性一票否决律】约束。');
        lines.push('- ⚖️ **【非对称偏敌修正 [-25, +8] · NPC 恶仙加成更高 · 零自动防御】**：恶仙难度下敌方除自身品阶功法/法宝/阵法/主场围攻修正外，强制自带 **【恶仙底蕴保底加成 +8 ~ +15】**（普通恶修 +8，真传/老怪/地头蛇 +12~+15；社交城府防线 +5~+10）；非境界净修正（玩家-敌方）执行**非对称偏敌硬封顶 [-25, +8]**（玩家正向最高 +8，敌方压制可达 -25，叠玩家伤毒可达 -35；社交封顶 [-15, +5]）；严禁加值洗白拼点落败；玩家未明写的防御/试毒/闪避**绝不自动代补**；无唯一天阶保命信物永久碎裂消耗时异地亲友禁千里闪现救场；商城限购溢价且低阶蛊禁一回合秒清高阶剧毒！');
        if (ctx.mindset.isNaive) {
            lines.push('- 💀 **【圣母轻信惩罚已触发】**：检测到玩家本轮行动存在轻信/不设防/留活口行为！本次判定难度 **DC 强制 +30**，且在场自由身猎食者/外部敌手获得**【背刺大成功】**，立即埋下致命暗桩或当场翻脸捅刀！');
        } else if (ctx.mindset.isHighScheme) {
            lines.push('- 🎯 **【高阶局势布局待核验】**：检测到借刀/诱杀/连环设局意图，须严格核验玩家是否确已付出前置回合铺垫、真实资源消耗或实质风险；仅布局成立时给予 **+5 ~ +8** 战术修正（且纳入非对称偏敌净修正 [-25, +8] 硬上限，用于抵消敌方 +8~+15 恶仙底蕴加成或微幅反超），绝不可口嗨白嫖！');
        } else if (ctx.mindset.isCautious) {
            lines.push('- 🛡️ **【黑森林生存及格线 (+0)】**：检测到常规防备/试毒/补刀/隐匿行为——此乃恶仙世界存活底线，仅免除圣母轻信惩罚，**无额外白嫖加值**。');
        }
        if (ctx.vuln.isWeak) {
            const subduedOnly = Boolean(ctx.npcLeverage && ctx.npcLeverage.subduedAllies.length > 0 && ctx.npcLeverage.freeSchemers.length === 0);
            if (subduedOnly) {
                lines.push(`- 🧠 **【受制同行者生存核算（当前生命:${ctx.vuln.hp}, 灵力:${ctx.vuln.mp}）】**：当前唯一在场且好感 < 90 的同伴（${ctx.npcLeverage.subduedAllies.join('、')}）处于禁制受制/共生绑定状态！面对外部死局与玩家虚弱，其第一反应必是权衡“禁制引爆/共死陪葬风险”，选择装乖配合、先求一同活命过关，严禁强行按群狼模板写其趁机下毒背刺！（外界妖兽、追兵与残阵杀机照常致命收割。）`);
            } else {
                const scopedNote = ctx.npcLeverage?.subduedAllies?.length ? `（已受禁制/共生挟制之【${ctx.npcLeverage.subduedAllies.join('、')}】仍须先算保命账，不无脑自爆）` : '';
                lines.push(`- 🩸 **【虚弱群狼猎杀】**：玩家当前处于虚弱/重伤状态（HP:${ctx.vuln.hp}, MP:${ctx.vuln.mp}），外围杀机与在场好感 < 90 且未受制的自由身恶仙将立刻生出趁病夺宝、落井下石或卖友求荣之念！${scopedNote}`);
            }
        }
        if (ctx.vuln.hasExposedWealth) {
            lines.push(`- 👁️ **【怀璧其罪】**：玩家身怀高阶信物/重宝，一旦在外人面前显露，必遭暗中觊觎与设伏截杀！`);
        }
        if (ctx.yaoshenShatter) {
            lines.push('- 🟢 **【唯一信物《药神令》主动碎裂求救已触发（三道代价铁律）】**：检测到玩家主动捏碎唯一天阶《药神令》！允许引动大罗金仙苏青檀跨空神念/化身救场，但必须同步落实：① `<JSONPatch>` 必须 `remove` 永久销毁 `/用户面板/持有物品/药神令`（全档仅此一次）；② 若身处大帝绝阵/归墟核心，仅能撕裂隙拘走玩家逃命，**严禁替玩家秒杀秘境首领平推副本**；③ 契合苏青檀“打晕绑回来/不会让你走”原设，救下后强制将玩家带回【南疆·药神谷（百草涧）】严加看管调理！');
        }
    }

    if (ctx.diff === 'evil' && ctx.bundledActions && ctx.bundledActions.count >= 3) {
        lines.push('- ⏳ **【单轮行动过载拦截（检测到 ' + ctx.bundledActions.count + ' 类并发大动作：' + ctx.bundledActions.categories.join('、') + '）】**：恶仙难度下每轮至多完成 **1~2 项**核心动作！严禁一回合内同时买药清毒+炼化+布阵+反杀全部成功！请按先后优先级仅结算前 1~2 项，其余动作强制因时间/真元/心神不足中断顺延，或遭敌方趁分心直接打断！');
    }

    if (ctx.dynamicEventDirective) {
        lines.push('');
        lines.push(ctx.dynamicEventDirective);
    }

    lines.push('*(铁律：以上骰点与裁决参数在思考块内**必须明确写出具体数字**——包括玩家原始骰点、加减修正总值、目标DC以及NPC具体点数与结果，方便玩家展开思考框查看核验；但正式故事正文中绝对禁止出现任何数字点数、DC或系统术语！只结算玩家已声明的动作，把绝境抉择权留给玩家，严禁替玩家想办法解围！)*');
    return lines.join('\n');
}
