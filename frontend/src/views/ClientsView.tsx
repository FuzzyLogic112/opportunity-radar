/** 4 · 客户管理：新建、编辑、查找、客户跟进提醒、关联订单。客户提醒与单笔订单提醒相互独立。 */
import { useEffect, useState } from 'react'
import { addLeaveGuard, navigate, num, setParams, useRoute } from '@/app/router'
import { Confirm, DemoNote, Drawer, Empty, ErrorBox, Field, Loaded, Money, PageHead, Pager, Unavailable } from '@/components/biz/ui'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/Island'
import { business, businessMode, emitBiz, errText, fieldErrors, fmtTime, fromLocalInput, toLocalInput, useBiz, useBizChanged, type S } from '@/lib/biz'

export default function ClientsView() {
  const { params } = useRoute()
  const q = params.get('q') || ''
  const ordering = params.get('ord') || 'name'
  const page = num(params, 'page') ?? 1
  const openId = num(params, 'id')
  const creating = params.get('new') === '1'
  const [editing, setEditing] = useState<S['Client'] | null>(null)
  const [text, setText] = useState(q)
  useEffect(() => { const t = setTimeout(() => { if (text !== q) setParams({ q: text, page: null }) }, 300); return () => clearTimeout(t) }, [text]) // eslint-disable-line react-hooks/exhaustive-deps

  const [list, reload] = useBiz((signal) => business.clients.list({ search: q || undefined, ordering, page }, signal), [q, ordering, page])
  useBizChanged(['clients'], reload)

  if (businessMode === 'unavailable') return <div className="page-in"><PageHead eyebrow="Clients" title="客户管理" sub="客户资料、跟进时间与关联订单。" /><Unavailable what="客户管理" /></div>

  const now = Date.now()
  return (
    <div className="page-in">
      <PageHead eyebrow="Clients" title="客户管理" sub="客户跟进时间提醒的是“联系这个客户”，与工作台里单笔订单的下次跟进提醒互不影响。"
        actions={<button className="btn primary" type="button" onClick={() => setParams({ new: 1 }, true)}><Icon name="plus" />新建客户</button>} />
      <DemoNote />
      <section className="card glass">
        <div className="toolbar biz" role="search">
          <div className="search"><Icon name="search" size={14} sw={1.7} /><input className="field" type="search" placeholder="搜索名称、联系方式或备注" value={text} onChange={(e) => setText(e.target.value)} aria-label="搜索客户" /></div>
          <select className="field" aria-label="排序" value={ordering} onChange={(e) => setParams({ ord: e.target.value, page: null })}>
            <option value="name">按名称</option><option value="follow_at">跟进时间最近</option><option value="-updated_at">最近更新</option><option value="-id">最近新建</option>
          </select>
        </div>
        <Loaded load={list} onRetry={reload} what="客户" rows={5}>
          {(d) => d.results.length === 0 ? <Empty title={q ? '没有匹配的客户' : '还没有客户'} action={<button className="btn sm primary" type="button" onClick={() => setParams({ new: 1 }, true)}>新建客户</button>} /> : (
            <>
              <div className="tbl clients" role="table" aria-label="客户">
                <div className="tr th" role="row"><span>客户</span><span>联系方式</span><span>客户跟进</span><span>备注</span><span>更新</span></div>
                {d.results.map((c) => {
                  const due = c.follow_at && Date.parse(c.follow_at) <= now
                  return (
                    <button type="button" className={'tr link' + (openId === c.id ? ' on' : '')} role="row" key={c.id} onClick={() => setParams({ id: c.id }, true)}>
                      <b className="clip">{c.name}</b>
                      <span className="clip muted">{c.contact || '—'}</span>
                      <span>{c.follow_at ? <span className={'badge ' + (due ? 'warn' : 'plain')}><i />{fmtTime(c.follow_at)}{c.reminded ? ' · 已提醒' : ''}</span> : <span className="muted">—</span>}</span>
                      <span className="clip muted">{c.note || '—'}</span>
                      <span className="muted">{fmtTime(c.updated_at)}</span>
                    </button>
                  )
                })}
              </div>
              <Pager count={d.count} page={page} hasNext={!!d.next} onPage={(p) => setParams({ page: p })} />
            </>
          )}
        </Loaded>
      </section>
      {openId != null && <ClientDetail id={openId} onClose={() => setParams({ id: null })} onEdit={setEditing} />}
      <ClientForm open={creating || !!editing} client={editing} onClose={() => { setEditing(null); if (creating) setParams({ new: null }) }}
        onSaved={(c) => { setEditing(null); setParams({ new: null, id: c.id }) }} />
    </div>
  )
}

function ClientDetail({ id, onClose, onEdit }: { id: number; onClose: () => void; onEdit: (c: S['Client']) => void }) {
  const [c, reload] = useBiz((signal) => business.clients.get(id, signal), [id])
  const [orders, reloadOrders] = useBiz((signal) => business.orders.list({ client: id, ordering: '-updated_at' }, signal), [id])
  useBizChanged(['clients'], reload)
  useBizChanged(['orders'], reloadOrders)
  const [clearing, setClearing] = useState(false)
  const [busy, setBusy] = useState(false)
  async function clearFollow() {
    setBusy(true)
    try { await business.clients.update(id, { follow_at: null }); toast('已清除客户跟进提醒；订单提醒不受影响'); emitBiz('clients') } catch (e) { toast(errText(e), true) } finally { setBusy(false); setClearing(false) }
  }
  return (
    <Drawer open onClose={onClose} title={<b>{c.state === 'ready' ? c.data.name : `客户 #${id}`}</b>}>
      <Loaded load={c} onRetry={reload} what="客户" rows={3}>
        {(x) => (
          <>
            <dl className="kv">
              <dt>联系方式</dt><dd>{x.contact || '—'}</dd>
              <dt>备注</dt><dd className="msg-pre">{x.note || '—'}</dd>
              <dt>客户跟进</dt><dd>{x.follow_at ? <>{fmtTime(x.follow_at, true)}{x.reminded ? <span className="badge plain" style={{ marginLeft: 6 }}>已提醒</span> : null}</> : '未设置'}</dd>
              <dt>创建</dt><dd>{fmtTime(x.created_at, true)}</dd>
            </dl>
            <div className="row-gap">
              <button className="btn sm" type="button" onClick={() => onEdit(x)}><Icon name="edit" />编辑</button>
              {x.follow_at && <button className="btn sm plain" type="button" onClick={() => setClearing(true)}>清除客户提醒</button>}
            </div>
            <Confirm open={clearing} title="清除客户跟进提醒" busy={busy} onCancel={() => setClearing(false)} onConfirm={clearFollow}>
              <p>只清除「{x.name}」的客户跟进时间。该客户名下订单在工作台设置的下次跟进提醒保持不变。</p>
            </Confirm>
          </>
        )}
      </Loaded>
      <div className="sec">
        <div className="sec-h"><h3>关联订单</h3><span className="aside">在订单详情中绑定或解绑</span></div>
        <Loaded load={orders} onRetry={reloadOrders} what="关联订单" rows={2}>
          {(d) => {
            const complete = !d.next
            const contract = d.results.reduce((n, o) => n + Number(o.contract_cny || 0), 0)
            return d.results.length === 0 ? <Empty title="还没有关联订单"><button type="button" className="linkbtn" onClick={() => navigate('orders')}>去全部订单绑定</button></Empty> : (
              <>
                <p className="muted sm">共 {d.count} 单{complete ? <>，确认合同额合计 <Money v={contract} /></> : '，数据超过一页，不显示合计'}。范围仅限绑定到该客户的订单。</p>
                <ul className="mini-list">{d.results.map((o) => (
                  <li key={o.id}><button type="button" className="linkbtn strong clip" onClick={() => navigate('orders', { client: id, id: o.id })}>{o.name}</button><span className="badge st" data-s={o.status}><i />{o.status}</span><span className="num muted">{Number(o.contract_cny || 0) > 0 ? `合同 ¥${o.contract_cny}` : '未定合同额'}</span></li>
                ))}</ul>
                <button className="btn sm plain" type="button" onClick={() => navigate('orders', { client: id })}>在全部订单中查看<Icon name="right" /></button>
              </>
            )
          }}
        </Loaded>
      </div>
    </Drawer>
  )
}

function ClientForm({ open, client, onClose, onSaved }: { open: boolean; client: S['Client'] | null; onClose: () => void; onSaved: (c: S['Client']) => void }) {
  const init = () => ({ name: client?.name ?? '', contact: client?.contact ?? '', note: client?.note ?? '', follow: toLocalInput(client?.follow_at) })
  const [f, setF] = useState(init)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [ferr, setFerr] = useState<Record<string, string>>({})
  useEffect(() => { if (open) { setF(init()); setErr(null); setFerr({}) } }, [open, client]) // eslint-disable-line react-hooks/exhaustive-deps
  const base = init()
  const dirty = open && JSON.stringify(f) !== JSON.stringify(base)
  useEffect(() => addLeaveGuard(() => (dirty ? '客户信息尚未保存，离开后会丢失。确定离开？' : null)), [dirty])

  async function save() {
    if (busy) return
    if (!f.name.trim()) { setFerr({ name: '名称不能为空' }); return }
    setBusy(true); setErr(null); setFerr({})
    try {
      let r: S['Client']
      if (client) {
        // 只提交修改过的字段；跟进时间未改动时省略，避免再次触发提醒
        const body: S['PatchedClientRequest'] = {}
        if (f.name !== base.name) body.name = f.name.trim()
        if (f.contact !== base.contact) body.contact = f.contact
        if (f.note !== base.note) body.note = f.note
        if (f.follow !== base.follow) body.follow_at = fromLocalInput(f.follow)
        r = await business.clients.update(client.id, body)
      } else {
        r = await business.clients.create({ name: f.name.trim(), contact: f.contact, note: f.note, follow_at: fromLocalInput(f.follow) })
      }
      toast(client ? '客户已更新' : '客户已创建')
      emitBiz('clients')
      onSaved(r)
    } catch (e) { setErr(errText(e)); setFerr(fieldErrors(e)) } finally { setBusy(false) }
  }
  return (
    <Drawer open={open} onClose={() => { if (busy) return; if (dirty && !confirm('客户信息尚未保存，关闭后会丢失。继续？')) return; onClose() }} title={<b>{client ? '编辑客户' : '新建客户'}</b>}
      footer={<div className="row-gap"><span className="grow" /><button className="btn" type="button" onClick={onClose} disabled={busy}>取消</button><button className="btn primary" type="button" onClick={save} disabled={busy || !dirty}>{busy ? '保存中…' : '保存'}</button></div>}>
      {err && <ErrorBox error={err} compact />}
      <div className="form">
        <Field label="名称" error={ferr.name} wide><input className="field" value={f.name} maxLength={150} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
        <Field label="联系方式" error={ferr.contact} wide><input className="field" maxLength={255} value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} placeholder="邮箱、电话或平台账号" /></Field>
        <Field label="客户跟进时间（北京时间）" error={ferr.follow_at} hint={f.follow ? <button type="button" className="linkbtn" onClick={() => setF({ ...f, follow: '' })}>清空</button> : '到时间会在站内提醒联系客户'}>
          <input className="field" type="datetime-local" value={f.follow} onChange={(e) => setF({ ...f, follow: e.target.value })} />
        </Field>
        <Field label="备注" error={ferr.note} wide><textarea className="field" rows={3} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      </div>
      <p className="muted sm">请只录入你确认过的客户信息。</p>
    </Drawer>
  )
}
