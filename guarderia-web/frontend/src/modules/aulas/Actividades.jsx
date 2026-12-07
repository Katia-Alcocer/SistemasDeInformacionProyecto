import React,{useEffect,useRef,useState} from 'react';
import {api} from '../../api/client.js';
import {useAuth} from '../../context/AuthContext.jsx';

export default function Actividades(){
  const {user}=useAuth();
  const admin=user?.rol==='ADMIN';
  const [groups,setGroups]=useState([]),[group,setGroup]=useState(''),[date,setDate]=useState('');
  const [data,setData]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false),[editing,setEditing]=useState(null);
  const key=useRef(crypto.randomUUID()),request=useRef(0);

  useEffect(()=>{let alive=true;setError('');
    api('/aulas/grupos').then(items=>{if(!alive)return;setGroups(items||[]);if(admin&&items?.length)setGroup(String(items[0].id_grupo));}).catch(e=>alive&&setError(e.message));
    return()=>{alive=false;};
  },[admin]);

  async function load(){
    if(admin&&!group)return;
    if(!admin&&!groups.length)return;
    const sequence=++request.current;setBusy(true);setError('');
    try{
      if(admin){const result=await api(`/aulas/grupos/${group}/actividades${date?`?fecha=${encodeURIComponent(date)}`:''}`);if(sequence===request.current)setData(result);}
      else{
        const results=await Promise.all(groups.map(g=>api(`/aulas/grupos/${g.id_grupo}/actividades`)));
        if(sequence===request.current)setData({fecha_operativa:results[0]?.fecha_operativa||'',actividades:results.flatMap((r,index)=>r.actividades.map(a=>({...a,grupo:groups[index]})))});
      }
    }catch(e){if(sequence===request.current){setData(null);setError(e.message);}}
    finally{if(sequence===request.current)setBusy(false);}
  }
  useEffect(()=>{setData(null);key.current=crypto.randomUUID();load();return()=>{request.current++;};},[group,date,groups]);

  async function save(event){
    event.preventDefault();
    const form=event.currentTarget,f=new FormData(form);setBusy(true);setError('');setNotice('');
    try{
      const body={fecha:f.get('fecha'),titulo:f.get('titulo'),descripcion:f.get('descripcion')||null,participantes:[]};
      const result=await api(`/aulas/grupos/${group}/actividades`,{method:'POST',headers:{'Idempotency-Key':key.current},body:JSON.stringify(body)});
      key.current=crypto.randomUUID();form.reset();setNotice(`Actividad registrada: ${result.id_actividad}`);await load();
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function update(event){
    event.preventDefault();const f=new FormData(event.currentTarget);setBusy(true);setError('');setNotice('');
    try{
      await api(`/aulas/actividades/${editing.id_actividad}`,{method:'PUT',body:JSON.stringify({id_grupo:Number(f.get('id_grupo')),fecha:f.get('fecha'),titulo:f.get('titulo'),descripcion:f.get('descripcion')||null,participantes:[]})});
      setEditing(null);setNotice('Actividad actualizada');await load();
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function cancel(activity){
    if(!window.confirm(`¿Cancelar la actividad "${activity.titulo}"?`))return;
    setBusy(true);setError('');setNotice('');
    try{await api(`/aulas/actividades/${activity.id_actividad}`,{method:'DELETE'});setNotice('Actividad cancelada');await load();}catch(e){setError(e.message);}finally{setBusy(false);}
  }

  if(!admin){
    if(!groups.length&&!error&&!busy)return <section><h1>Actividades del día</h1><p>Aún no tienes un grupo asignado. Consulta con administración.</p></section>;
    return <section><h1>Actividades del día</h1>{busy&&<p role="status">Cargando actividades…</p>}<p role="alert">{error}</p>{!busy&&!error&&(!data?.actividades?.length?<p>No hay actividades programadas para tu grupo el día de hoy</p>:data.actividades.map(a=><article key={a.id_actividad}><h2>{a.titulo}</h2>{a.grupo&&<p>{a.grupo.codigo} · {a.grupo.nombre}</p>}<p>{a.descripcion}</p>{a.participantes?.length>0&&<ul>{a.participantes.map(p=><li key={p.id_asistencia}>{p.nombres} {p.apellido_paterno}{p.observaciones?`: ${p.observaciones}`:''}</li>)}</ul>}</article>))}</section>;
  }

  return <><section><h1>Actividades de aula</h1>
    <label>Grupo<select name="grupo_consulta" value={group} disabled={busy} onChange={e=>setGroup(e.target.value)}><option value="">Seleccionar</option>{groups.map(g=><option key={g.id_grupo} value={g.id_grupo}>{g.codigo} · {g.nombre}</option>)}</select></label>
    <label>Filtrar por fecha<input name="fecha_consulta" type="date" value={date} disabled={busy} onChange={e=>setDate(e.target.value)}/></label>
    <p role="alert">{error}</p><p role="status">{notice}</p><button disabled={busy||!group} onClick={load}>Actualizar actividades</button>
  </section>
  {group&&<><section><h2>Registrar actividad</h2><form onSubmit={save} onChange={()=>{key.current=crypto.randomUUID();}}>
    <label>Fecha de la actividad<input name="fecha" type="date" defaultValue={date||data?.fecha_operativa||''} required disabled={busy}/></label>
    <label>Título de la actividad<input name="titulo" required minLength={3} maxLength={160} disabled={busy}/></label>
    <label>Descripción<textarea name="descripcion" maxLength={2000} disabled={busy}/></label>
    <button type="submit" disabled={busy}>Registrar actividad</button>
  </form></section>
  <section><h2>Actividades programadas</h2>{busy&&<p role="status">Cargando actividades…</p>}{data&&!busy&&!data.actividades.length&&<p>Sin actividades programadas para esta consulta.</p>}
  {data?.actividades.map(a=>editing?.id_actividad===a.id_actividad?<form key={a.id_actividad} onSubmit={update}>
    <label>Grupo<select name="id_grupo" defaultValue={a.id_grupo} disabled={busy}>{groups.map(g=><option key={g.id_grupo} value={g.id_grupo}>{g.codigo} · {g.nombre}</option>)}</select></label>
    <label>Fecha<input name="fecha" type="date" defaultValue={a.fecha} required disabled={busy}/></label>
    <label>Título<input name="titulo" defaultValue={a.titulo} required minLength={3} maxLength={160} disabled={busy}/></label>
    <label>Descripción<textarea name="descripcion" defaultValue={a.descripcion||''} maxLength={2000} disabled={busy}/></label>
    <button type="submit" disabled={busy}>Guardar cambios</button><button type="button" disabled={busy} onClick={()=>setEditing(null)}>Cancelar edición</button>
  </form>:<article key={a.id_actividad}><h3>{a.titulo}</h3><p>{a.descripcion}</p><p>{a.fecha} · Actividad {a.id_actividad}</p><div><button disabled={busy} onClick={()=>setEditing(a)}>Editar</button><button disabled={busy} onClick={()=>cancel(a)}>Eliminar / cancelar</button></div></article>)}</section></>}
  </>;
}
