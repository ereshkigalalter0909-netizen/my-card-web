import { useEffect, useState } from 'react'
import { activeBook } from './sillytavern/library'
import type { LorebookEntry } from './sillytavern/importer'

// 对应内置世界书系统条目，入世前只读。
export const systems = {
  天命主角系统:'所有判定直接取骰面最大值，险境里也常占先机。',
  天命反派系统:'专克天命主角，与其交手时判定额外加 30 点。',
  摆烂系统:'休息、发呆也有收益，越能放下争夺，所得越多。',
  作死系统:'生命越低，属性越高。愿意压低血线才能发挥威力。',
  抽象系统:'用出人意料的举动干扰敌人，越不合常理，精神压力越大。',
  美食家系统:'品尝并消化食物，解析其中的特质，择取能力留为己用。',
  坑爹系统:'任务难度与回报时常颠倒，一件小事也可能换来重宝。',
  霉运系统:'常被意外缠身，要学会在接踵而至的灾祸里寻找转机。',
  神级教师系统:'传授功法与经验，亲传弟子学有所成后，师父获得加倍回馈。',
  神医系统:'救治生灵可获生命本源，长久提升自身属性。',
  老六系统:'主动避开纷争，凭安然度过的日子积累收益，适合隐忍潜修。',
  神级工匠系统:'触摸物品便能解析材质与结构，适合钻研器物工艺。',
  黑科技系统:'以超维智脑辅助判断，各类判定额外加 10 点。',
  反向鸡汤系统:'用带有精神暗示的言语打击对手，瓦解其斗志。',
  文化入侵系统:'让异世人接触地球文艺作品，借传播扩大影响。',
  造物主系统:'双手可解析、重构物质，适合亲手打造所需之物。',
  异火系统:'从骨灵冷火起步，寻访并融合二十二种异火，需防吞噬反噬。',
  红尘练心系统:'与羁绊之人相处、同修，在红尘情缘中精进。',
  签到打卡系统:'每日可免费签到一次，游历途中也能积攒奖励。',
  剧本修正系统:'预知未来大事，提前布局，尝试改写既定命运。',
  采补劫运系统:'战败后可从采补劫难中获得系统点数，以逆境换取成长。',
  KF系统:'以凡人之身行走修仙界，失去常规修为与法力，能避开修士探查。',
  玄牝调教系统:'围绕女修关系与支配任务展开的成人向路线。',
  MartinS系统:'开启森罗法眼，窥破虚妄，洞察生灵隐藏的信息。',
  蛊修系统:'沿用苍玄境界，以养蛊、炼蛊、御蛊构筑自己的战法。',
  天命养尸系统:'又称万古养尸系统。拘魂炼幡，血棺养僵，驱使尸傀大军。',
  'Resident Evil −Sorrowful Night系统':'以灵石驱动现代枪械和战术载具，靠火力与补给在异界求生。',
  恕瑞玛的崛起系统:'掌御太阳之力，召唤黄沙军团与飞升者并肩作战。',
  黑伤魂系统:'觉醒杀戮血脉，催动黑色杀气，以神兵黑伤近身搏杀。',
  'ChatGPT Agent系统':'与太古白龙娘相伴，完成委托赚取美金，补充算力、升级模型，逐步解放龙族真身。',
  千问GO:'与千问真魂结契，随时请教万界见闻、推演疑难，由她随行护道。',
}

// Only show reviewed descriptions with a live routing entry and an actual rules chapter.
export function listedSystems(book:LorebookEntry[]){
  const live=book.filter(e=>!e.disable&&!e.excluded)
  const router=live.find(e=>e.comment==='系统')?.content??''
  const titles=new Set(Array.from(router.replace(/\/\/[^\n]*/g,'').matchAll(/\btitle\s*:\s*['"]([^'"]+)['"]/g),m=>m[1]))
  return Object.entries(systems).filter(([name])=>titles.has(name)&&live.some(e=>{
    if(e.comment!==name)return false
    const body=e.content?.replace(/<%[\s\S]*?%>|<!--[\s\S]*?-->/g,'').trim()??''
    return !/^(?:已)?(?:淘汰|废弃|停用|下架)/.test(body)&&/(核心|效果|奖励|特性|权能|系统目标|基础设定|系统类型|被动天赋|激活条件)/.test(body)&&body.length>60
  }))
}

export function Systems({back}:{back:()=>void}) {
  const [q,setQ]=useState('')
  const [list,setList]=useState<ReturnType<typeof listedSystems>>()
  const [attempt,retry]=useState(0)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    let current=true
    activeBook().then(book=>{if(current)setList(listedSystems(book.entries))})
      .catch(()=>{if(current)setFailed(true)})
    return ()=>{current=false}
  },[attempt])
  const entries=(list??[]).filter(pair=>pair.join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  return <section className="entry-form role-creator forge" aria-label="系统总览">
    <div className="creator-scroll" key={q}>
      {entries.map(([name,intro])=><article key={name}><strong>{name}</strong><p>{intro}</p></article>)}
      {failed?<button className="identity-clear" onClick={()=>{setFailed(false);retry(attempt+1)}}>目录加载失败，点击重试</button>
        :!list?<p>正在核对可用系统…</p>:!list.length?<p>当前世界书暂无可查阅的系统。</p>
        :!entries.length&&<p>没有匹配的系统，试试其他名称或玩法。</p>}
    </div>
    <div className="creator-footer"><div><strong>系统总览{list&&' · '+entries.length+' 项'}</strong><small>仅供查阅，入世后再择系统。</small></div>
      <div className="entry-actions"><input type="search" placeholder="搜索名称或玩法" aria-label="搜索系统" value={q} onChange={e=>setQ(e.target.value)}/><button className="entry-back" onClick={back}>返回</button></div>
    </div>
  </section>
}
