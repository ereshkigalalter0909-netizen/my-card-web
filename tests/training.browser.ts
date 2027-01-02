import { freshBuild, type Grade } from '../src/creation'
import { creationGuide, trainingPlan } from '../src/training'

export function testTraining(){
  const rates:Record<Grade,number>={丁:0.5,丙:1,乙:1.4,甲:1.75,十绝体:2}
  for(const grade of Object.keys(rates) as Grade[]){
    const build={...freshBuild(),grade}
    const panel={修为境界:'炼体境初期',修炼进度:0,进度余量:0}
    const raw={用户面板:panel}
    const full=trainingPlan(build,raw,'闭关三年')!
    if(full.gain!==100*rates[grade])throw Error(grade+'等闭关倍率')
    let total=0
    for(let day=0;day<1095;day++){
      const plan=trainingPlan(build,raw,'修炼一天')!
      if(!Number.isInteger(plan.gain)||plan.gain<0)throw Error('每日修为增量必须为非负整数')
      total+=plan.gain
      Object.assign(panel,{修为境界:plan.realm,修炼进度:plan.progress,进度余量:plan.carry})
    }
    if(total!==full.gain||panel.修为境界!==full.realm||panel.修炼进度!==full.progress)throw Error(grade+'等分段闭关结算不一致')
  }
  const raw={用户面板:{修为境界:'炼体境初期',修炼进度:99,进度余量:990000}}
  const guide=creationGuide({...freshBuild(),grade:'甲',talents:['天赋卓绝']},raw,'修炼一天')
  if(!guide.includes('修炼速度×2.3625。')||!guide.includes('进度增加1个百分点，结算后为炼体境中期 0%'))throw Error('突破时预告增量与倍率')
}
