import React,{useEffect,useState} from 'react';
import {api} from '../../api/client.js';
import {useAuth} from '../../context/AuthContext.jsx';
import StockOperations,{SupplyNotices} from '../insumos/StockOperations.jsx';
export default function AulaInsumos(){
  const {user}=useAuth(),admin=user?.rol==='ADMIN';
  const [groups,setGroups]=useState([]),[groupsLoaded,setGroupsLoaded]=useState(false),[selected,setSelected]=useState(''),[data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{api('/aulas/grupos').then(items=>setGroups(items)).catch(e=>setError(e.message)).finally(()=>setGroupsLoaded(true));},[]);
  async function load(id=selected){if(!id){setData(null);return;}setBusy(true);setError('');try{setData(await api(`/aulas/grupos/${id}/insumos`));}catch(e){setData(null);setError(e.message);}finally{setBusy(false);}}
  useEffect(()=>{setData(null);load();},[selected]);
  return <><section><h1>Inventario de aula</h1><p>{admin?'Se muestran los menores activos inscritos en el grupo y sus saldos de insumos.':'Se muestran los menores con ingreso registrado hoy, aún sin entrega, en tus grupos vigentes.'}</p><label>Grupo del aula<select name="grupo_aula" value={selected} onChange={e=>setSelected(e.target.value)} disabled={busy}><option value="">Seleccionar</option>{groups.map(g=><option key={g.id_grupo} value={g.id_grupo}>{g.codigo} · {g.nombre}</option>)}</select></label><p role="alert">{error}</p>{selected&&<button onClick={()=>load()} disabled={busy}>Actualizar saldos</button>}{busy&&<p role="status">Consultando aula…</p>}{groupsLoaded&&!groups.length&&!error&&<p>No hay grupos activos disponibles.</p>}{groupsLoaded&&groups.length>0&&!selected&&<p>Selecciona un grupo para consultar sus inventarios.</p>}</section>
    {data&&<><p>Fecha operativa: {data.fecha_operativa}</p>{!data.menores.length&&<section><p>{admin?'No hay menores activos inscritos en este grupo.':'No hay menores presentes en este grupo.'}</p></section>}{data.menores.map(c=><section key={c.id_menor}><h2>{c.nombres} {c.apellido_paterno}</h2><p>{c.codigo}</p>{c.insumos.length?<div className="table-wrap"><table><thead><tr><th>Insumo</th><th>Saldo individual</th></tr></thead><tbody>{c.insumos.map(i=><tr key={i.id_insumo_menor}><td>{i.nombre}</td><td>{i.cantidad_actual} {i.unidad}</td></tr>)}</tbody></table></div>:<p>No hay insumos registrados para este menor.</p>}{admin&&!c.id_asistencia?<p>Los consumos y avisos solo se pueden registrar cuando el menor está presente hoy y aún no tiene entrega.</p>:<><StockOperations key={`${selected}-${c.id_menor}`} items={c.insumos} classroom onSaved={load}/><SupplyNotices items={c.insumos} notices={c.avisos} classroom onSaved={load}/></>}</section>)}</>}
  </>;
}
