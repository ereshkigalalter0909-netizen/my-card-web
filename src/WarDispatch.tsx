import { useEffect, useRef } from 'react'
import { ChevronsRight, X } from 'lucide-react'
import { dateOf } from './calendar'
import { events, type Campaign, type War } from './worldEvents'

const dispatches:Record<War,[string,string,string]>={
  yin:['阴罗','冽风关外下了三日红雪。今晨守军认出了走在阵前的人，那是上月阵亡的同袍。','阴罗宗祭起万魂幡，驱使尸军南下。天家已封关迎敌，倘若关城失守，北原万民皆将沦为血祭之资。'],
  breach:['古魔','天穹裂开一线，金光映彻江面。守渡人起初以为是日出，直到第一面魔旗越过山头。','界隙尚窄，圣祖真身难渡。三支魔军已分道而来，小宗门接连覆灭，唯大夏诸关仍在苦战。'],
  frost:['永霜','镇霜长关的烽火冻在了半空。更鼓响过二声，骨龙的影子便盖住了整座关城。','燕北冥得玄冥骨玺，唤醒北地亡军。死廷铁骑所过之处，江河封冻，四时只余一冬。'],
  star:['陨星','正午，万家点灯。遮住天日的是一艘艘越过界门的魔舰，舰底垂下的锁链扫断了城楼。','陨星圣祖斯瑞格斯亲征，魔将驱兽开道，战车随后。人族与飞灵族的俘虏已被押上同一艘船。'],
  crown:['烬夜','陨星的王旗落地，巴尔却没有收剑。他把那张沾了血的盟书，轻轻推回你面前。','魔军止步于灵界，旧约仍须兑现。王座空悬，诸圣祖已尽召麾下兵马，等你定夺这一战的归宿。'],
}
export function WarDispatch({event:e,more,onRead,onClose}:{
  event:Campaign & {kind:War}; more:boolean; onRead:()=>void; onClose:()=>void
}){
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    dialog.current?.showModal()
    dialog.current?.querySelector('h2')?.focus({preventScroll:true})
  },[])
  const [seal,opening,report]=dispatches[e.kind]
  const [name,,,objective]=events[e.kind]
  const mission=e.kind==='frost'?'斩杀领军霜将'+e.goals.join('、')+'。'+(e.goals.includes('玄晦')?'玄晦的命匣也须摧毁。':''):objective
  return <dialog className={'war-dispatch war-'+e.kind} ref={dialog} aria-labelledby="war-name"
    onCancel={ev=>{ev.preventDefault();onClose()}}>
    <article>
      <button type="button" className="war-dismiss" aria-label="合上战报" onClick={onClose}><X size={20}/></button>
      <div className="war-rubric">{e.end?'烽火旧闻':'天下大变'}</div>
      <h2 id="war-name" tabIndex={-1}>{name}</h2>
      <div className="war-date">{dateOf(e.start).label}　·　{e.kind==='yin'?'凡界 · ':''}{e.place}</div>
      <div className="war-painting"><img src={'/chronicle/'+e.kind+'.webp'} alt={name+'战图'} fetchPriority="high" /></div>
      <div className="war-edict">
        <span className="war-seal" aria-hidden="true">{seal}</span>
        <div><p>{opening}</p><p>{report}</p></div>
      </div>
      <p className="war-objective"><span>{e.end?'终局':'破局'}</span>{e.result??mission}</p>
      <footer>
        <button type="button" onClick={onClose}>返回正文</button>
        <button type="button" onClick={onRead}>{more?'下一封战报':e.end?'翻阅年表':'查阅战局'}<ChevronsRight size={17}/></button>
      </footer>
    </article>
  </dialog>
}
