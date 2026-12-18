export type Pill = {
  名称:string; 数量:number; 品阶:string; 作用:string
  适用境界?:string; 定位?:string; 限制?:string; 禁忌?:string; 特点?:string
}

export function pillNotes(pill:Pill) {
  return (['限制','禁忌','特点'] as const).flatMap(key=>pill[key] ? [key+' · '+pill[key]] : [])
}
