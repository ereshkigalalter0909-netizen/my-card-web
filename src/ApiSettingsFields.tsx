import { useState } from 'react'
import { type ApiSettings, type Endpoint } from './sillytavern/api-router'

function Connection({ name, value }: { name: 'primary' | 'secondary'; value?: Endpoint }) {
  const label = name === 'primary' ? '主' : '次'
  return <div className="api-connection">
    <label>{label}接口基础地址 · Base URL<input type="url" name={name + 'Url'} required placeholder="https://api.openai.com/v1" defaultValue={value?.baseUrl} /></label>
    <label>{label}模型名称 · Model<input name={name + 'Model'} required defaultValue={value?.model} /></label>
    <label>API Key<input name={name + 'Key'} type="password" autoComplete="off" placeholder="本地服务可留空" defaultValue={value?.apiKey} /></label>
  </div>
}

export function ApiSettingsFields({ settings }: { settings: ApiSettings | null }) {
  const [online, setOnline] = useState(!!settings)
  const [split, setSplit] = useState(!!settings?.secondary?.enabled)
  return <>
    <label className="checkbox"><input type="checkbox" name="online" checked={online} onChange={e => setOnline(e.target.checked)} /> 使用 OpenAI 兼容接口</label>
    {online ? <>
      <p className="muted">剧情、对话历史与角色状态会发送到所选服务。地址、模型和密钥仅以明文保存在此浏览器，不随存档导出。</p>
      <Connection name="primary" value={settings ?? undefined} />
      <label className="checkbox"><input type="checkbox" name="split" checked={split} onChange={e => setSplit(e.target.checked)} /> 总结与变量交给次接口，失败时由主接口接手</label>
      {split && <Connection name="secondary" value={settings?.secondary} />}
    </> : <p className="muted">勾选后填写连接信息即可继续剧情。取消勾选并保存会清除本机连接配置。</p>}
  </>
}
