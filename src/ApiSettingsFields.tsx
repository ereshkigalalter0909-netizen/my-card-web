import { useEffect, useRef, useState } from 'react'
import { listModels, type ApiSettings, type Endpoint } from './sillytavern/api-router'

function Connection({ name, value }: { name: 'primary' | 'secondary'; value?: Endpoint }) {
  const label = name === 'primary' ? '主' : '次'
  const [model, setModel] = useState(value?.model ?? '')
  const [models, setModels] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  function resetList() {
    request.current?.abort()
    setLoading(false)
    setMessage('')
    setModels([])
  }

  async function connect(form: HTMLFormElement) {
    resetList()
    const controller = new AbortController()
    request.current = controller
    const data = new FormData(form)
    setLoading(true)
    try {
      const ids = await listModels(String(data.get(name + 'Url') ?? ''), String(data.get(name + 'Key') ?? ''), controller.signal)
      if (!controller.signal.aborted) setModels(ids)
    } catch (error) {
      if (!controller.signal.aborted) setMessage((error as Error).message)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return <div className="api-connection">
    <label>{label}接口基础地址 · Base URL<input type="url" name={name + 'Url'} required placeholder="https://api.openai.com/v1" defaultValue={value?.baseUrl} onChange={resetList} /></label>
    <label>API Key<input name={name + 'Key'} type="password" autoComplete="off" placeholder="本地服务可留空" defaultValue={value?.apiKey} onChange={resetList} /></label>
    <div className="model-discovery">
      <button type="button" disabled={loading} onClick={e => void connect(e.currentTarget.form!)}>
        {loading ? '连接中…' : models.length ? '刷新模型列表' : '连接并拉取模型'}
      </button>
      <span role="status">{message || (models.length ? '已连接 · 获取到 ' + models.length + ' 个模型' : '')}</span>
    </div>
    {models.length > 0 && <label>{label}接口可用模型
      <select value={models.includes(model) ? model : ''} onChange={e => setModel(e.target.value)}>
        <option value="" disabled>请选择模型</option>
        {models.map(id => <option key={id} value={id}>{id}</option>)}
      </select>
    </label>}
    <label>{label}模型名称 · Model<input name={name + 'Model'} required placeholder="从列表选择或手动填写" value={model} onChange={e => setModel(e.target.value)} /></label>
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
