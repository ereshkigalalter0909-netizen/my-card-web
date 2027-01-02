import type { LorebookEntry } from './importer'

const rule='按主控命格给出的本轮修炼结果叙述，不再叠加骰点或进度。未提供命格时按普通资质和实际机缘处理。'

// Published editions may still contain the retired rule and copies in difficulty templates.
export function currentCultivation(entries:LorebookEntry[]){
  return entries.filter(e=>!String(e.comment??'').endsWith('天才修炼加成')).map(e=>{
    if(!e.content?.includes('天才修炼加成')&&!e.content?.includes('昔日天才{{user}}'))return e
    const content=e.content.replaceAll('昔日天才{{user}}','{{user}}')
      .replace(/（注：[^（）\n]*天才修炼加成[^（）\n]*）/g,'')
      .replace(/强制套用世界书[^\n]*天才修炼加成[^\n]*(?:\n[ \t]*\*[^\n]*判定值无条件[^\n]*)*/g,rule)
      .replace(/修炼算式：[^\n]*天才修炼加成[^\n]*/g,'修炼结算采用以下规则。'+rule)
      .replace(/(?:强制叠加|严格套用)\s*天才修炼加成（[^）]*）(?:与宝宝模式效率翻倍)?[，；]?/g,rule)
    return {...e,content}
  })
}
