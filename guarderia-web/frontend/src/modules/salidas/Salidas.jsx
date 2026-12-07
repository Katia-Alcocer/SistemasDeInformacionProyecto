import React,{useEffect,useRef,useState} from 'react';
import {api} from '../../api/client.js';

const mealTypes={DESAYUNO:'Desayuno',COLACION:'Colación',COMIDA:'Comida',MERIENDA:'Merienda'};
const portions={NADA:'No consumió',CUARTO:'1/4 de la ración',MEDIA:'1/2 de la ración',TRES_CUARTOS:'3/4 de la ración',COMPLETA:'Ración completa'};
const medicationResults={ADMINISTRADA:'Administrada',NO_QUISO:'No quiso',RECHAZO:'Rechazó',VOMITO:'Vomito',NO_FUE_POSIBLE:'No fue posible administrarlo',OTRO:'Otro'};

function DailySummary({summary}){
  const activities=summary.actividades||[],food=summary.alimentacion||[],medicines=summary.medicamentos||[],care=summary.enfermeria||[];
  return <section>
    <h2>Información del día para informar a la familia</h2>
    <p>Fecha operativa: {summary.fecha} · Ingreso: {summary.ingreso_at} UTC</p>
    <h3>Actividades</h3>
    {activities.length?activities.map(a=><article key={a.id_actividad}><strong>{a.titulo}</strong>{a.descripcion&&<p>{a.descripcion}</p>}{a.observaciones&&<p>Observaciones: {a.observaciones}</p>}</article>):<p>No hay actividades registradas para hoy.</p>}
    <h3>Alimentación</h3>
    {food.length?food.map((item,index)=><article key={item.id_registro||index}>
      <strong>{mealTypes[item.tipo_comida]||item.tipo_comida}: {portions[item.racion]||item.racion}</strong>
      {item.platillo&&<p>Platillo: {item.platillo}</p>}
      {item.observaciones&&<p>Observaciones: {item.observaciones}</p>}
      {item.registrado_at&&<p>Registrado: {item.registrado_at} UTC</p>}
    </article>):<p>No hay registros de alimentación para hoy; no se puede confirmar si comió.</p>}
    <h3>Medicamentos</h3>
    {medicines.length?medicines.map(item=><article key={item.id_administracion}>
      <strong>{item.medicamento}</strong>
      <p>Estado: {item.estado==='APLICADA'?'Administrado':item.estado==='OMITIDA'?`No administrado${item.resultado?`: ${medicationResults[item.resultado]||item.resultado}`:''}`:'Pendiente de confirmación'}</p>
      {item.hora&&<p>Horario programado: {item.hora}</p>}
      {(item.dosis_aplicada||item.dosis)&&<p>Dosis: {item.dosis_aplicada||item.dosis} {item.unidad}{item.dosis_aplicada?' (aplicada)':' (prescrita)'}</p>}
      {item.via&&<p>Vía: {item.via}</p>}
      {item.motivo_resultado&&<p>Motivo: {item.motivo_resultado}</p>}
      {item.observaciones&&<p>Observaciones: {item.observaciones}</p>}
      {item.aplicada_at&&<p>Administrado: {item.aplicada_at} UTC</p>}
      {item.estado==='OMITIDA'&&item.resuelta_at&&<p>Registro de omisión: {item.resuelta_at} UTC</p>}
    </article>):<p>No hay medicamentos programados o registrados para hoy.</p>}
    <h3>Incidentes y atención de enfermería</h3>
    {care.length?care.map(item=><article key={item.id_atencion}>
      <strong>{item.tipo_incidente||'Atención registrada'} · {item.atendido_at} UTC</strong>
      <p>Motivo: {item.motivo}</p>
      {item.acciones&&<p>Acciones realizadas: {item.acciones}</p>}
      {item.observaciones&&<p>Observaciones: {item.observaciones}</p>}
      {Boolean(item.requiere_recoleccion)&&<p role="status">Esta atención indicó que se requiere contactar a la familia para recoger al menor.</p>}
    </article>):<p>No se reportaron incidentes o atenciones de enfermería para hoy.</p>}
    {summary.observaciones_entrega&&<p>Observaciones de entrega: {summary.observaciones_entrega}</p>}
  </section>;
}

export default function Salidas(){
  const [data,setData]=useState(null),[selected,setSelected]=useState(''),[selectedLink,setSelectedLink]=useState(''),[detail,setDetail]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
  const key=useRef(crypto.randomUUID()),sequence=useRef(0);
  async function list(){
    setLoading(true);setError('');
    try{setData(await api('/recepcion/salidas'));}
    catch(e){setData(null);setSelected('');setSelectedLink('');setDetail(null);setError(e.message);}
    finally{setLoading(false);}
  }
  async function load(id=selected){
    const current=++sequence.current;
    if(!id){setDetail(null);return;}
    setBusy(true);setError('');
    try{const result=await api(`/recepcion/salidas/${id}`);if(current===sequence.current)setDetail(result);}
    catch(e){if(current===sequence.current){setDetail(null);setError(e.message);}}
    finally{if(current===sequence.current)setBusy(false);}
  }
  useEffect(()=>{list();},[]);
  useEffect(()=>{setDetail(null);key.current=crypto.randomUUID();load();return()=>{sequence.current++;};},[selected]);
  async function submit(event){
    event.preventDefault();const form=new FormData(event.currentTarget);setBusy(true);setError('');setNotice('');
    try{
      const result=await api('/recepcion/salida',{method:'POST',headers:{'Idempotency-Key':key.current},body:JSON.stringify({id_asistencia:detail.asistencia.id_asistencia,id_vinculo:Number(form.get('vinculo')),id_alerta_recoleccion:form.get('alerta')?Number(form.get('alerta')):null,codigo_gafete:form.get('gafete').trim()||null,identidad_verificada:form.get('identidad')==='on',metodo_verificacion:form.get('metodo'),confirmacion:form.get('confirmacion')==='on',observaciones:form.get('observaciones')})});
      key.current=crypto.randomUUID();setNotice(`Entrega registrada: ${result.id_entrega}${result.tardia?' · Retardo pendiente de revisión':''}`);await load();await list();
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  const summary=detail?.entrega?.resumen_diario||detail?.resumen;
  const deliveredPerson=detail?.autorizados?.find(person=>Number(person.id_persona)===Number(detail?.entrega?.identidad_receptor?.id_persona));
  const selectedPerson=detail?.autorizados?.find(person=>String(person.id_vinculo)===String(selectedLink))||deliveredPerson;
  return <>
    <section>
      <h1>Salida segura</h1>
      <p>La persona que recoge debe tener autorización nominativa vigente. Un gafete no sustituye el cotejo de identidad.</p>
      {loading&&!data&&<p role="status">Cargando asistencias de hoy…</p>}
      {data&&<p>Salida ordinaria: {data.ventana.inicio} a antes de {data.ventana.fin_exclusivo}. Una entrega posterior registra retardo pendiente, sin aprobación automática.</p>}
      {data&&data.asistencias.length===0&&<p role="status">No hay asistencias aceptadas para la fecha operativa {data.fecha_operativa}. Las opciones de salida aparecerán cuando se acepte un ingreso.</p>}
      <label>Asistencia para entrega
        <select value={selected} disabled={busy||loading||!data?.asistencias.length} onChange={event=>{setSelected(event.target.value);setSelectedLink('');setError('');setNotice('');}}>
          <option value="">{loading&&!data?'Cargando asistencias…':data?.asistencias.length?'Seleccionar':data?'Sin asistencias aceptadas hoy':'No disponible'}</option>
          {data?.asistencias.map(attendance=><option key={attendance.id_asistencia} value={attendance.id_asistencia}>{attendance.codigo} · {attendance.nombres} {attendance.apellido_paterno}{attendance.id_entrega?' · Entregado':''}</option>)}
        </select>
      </label>
      <p role="alert">{error}</p><p role="status">{notice}</p>
      {selected&&<button disabled={busy} onClick={()=>load()}>Actualizar ficha de salida</button>}
    </section>
    {busy&&!detail&&selected&&<p role="status">Cargando información del menor…</p>}
    {detail&&<>
      <section>
        <h2>{detail.asistencia.nombres} {detail.asistencia.apellido_paterno}</h2>
        <div className="exit-identity">
          <article>
            <h3>Menor que se entregará</h3>
            {detail.asistencia.foto_disponible?<img className="person-photo" src={`/api/v1/admin/menores/${detail.asistencia.id_menor}/foto`} alt={`Fotografía del menor ${detail.asistencia.nombres}`}/>:<p role="status">No hay una fotografía registrada para este menor.</p>}
          </article>
          {selectedPerson&&<article>
            <h3>Persona autorizada seleccionada</h3>
            <p>{selectedPerson.nombre} · {selectedPerson.parentesco}</p>
            {selectedPerson.foto_disponible?<img className="person-photo" src={`/api/v1/personas/${selectedPerson.id_persona}/foto`} alt={`Fotografía de ${selectedPerson.nombre}`}/>:<p role="status">No hay una fotografía registrada para {selectedPerson.nombre}.</p>}
          </article>}
        </div>
        <p>Fecha del servidor: {detail.fecha_operativa} · Hora: {detail.hora_servidor}</p>
        {detail.recolecciones?.length>0&&<aside role="status">
          <h3>Solicitud de recolección urgente</h3>
          {detail.recolecciones.map(alert=><p key={alert.id_alerta}>Solicitud {alert.id_alerta} · {alert.estado} · Registrada: {alert.creada_at} UTC</p>)}
        </aside>}
        {detail.autorizados.length>0?<><h3>Personas autorizadas vigentes para recoger</h3><ul>{detail.autorizados.map(person=><li key={person.id_vinculo}>{person.nombre} · {person.tipo} · {person.parentesco}</li>)}</ul></>:<p role="alert">No hay personas autorizadas vigentes disponibles. No se permite entregar.</p>}
        {summary&&<DailySummary summary={summary}/>}
        {detail.entrega?<><h3>Entrega confirmada</h3><p>{detail.entrega.identidad_receptor?.nombre} · {detail.entrega.entregado_at} UTC · Usuario {detail.entrega.id_usuario}</p></>:<form onSubmit={submit} onChange={()=>{key.current=crypto.randomUUID();}}>
          <fieldset disabled={busy}>
            <legend>Verificación de quien recoge</legend>
            <label>Persona autorizada que recoge
              <select name="vinculo" value={selectedLink} onChange={event=>setSelectedLink(event.target.value)} required>
                <option value="">Seleccionar después de cotejar identidad</option>
                {detail.autorizados.map(person=><option key={person.id_vinculo} value={person.id_vinculo}>{person.nombre} · {person.tipo} · {person.parentesco}</option>)}
              </select>
            </label>
            <label>Solicitud urgente de enfermería (opcional)
              <select name="alerta"><option value="">Salida ordinaria</option>{detail.recolecciones?.map(alert=><option key={alert.id_alerta} value={alert.id_alerta}>Solicitud {alert.id_alerta} · {alert.estado}</option>)}</select>
            </label>
            <label>Código de gafete (opcional, adicional al vínculo)<input name="gafete" type="password" autoComplete="off" maxLength={48} pattern="[a-fA-F0-9]{48}"/></label>
            <label>Método de cotejo<select name="metodo"><option value="DOCUMENTO">Documento físico de identidad</option><option value="CHECK">Cotejo manual registrado</option></select></label>
            <label className="check"><input name="identidad" type="checkbox" required/>Cotejé la identidad con la persona autorizada seleccionada</label>
            <label className="check"><input name="confirmacion" type="checkbox" required/>Confirmo la entrega del menor a esa persona</label>
            <label>Observaciones de entrega<textarea name="observaciones" required minLength={3} maxLength={1000}/></label>
          </fieldset>
          <button disabled={busy||!detail.autorizados.length}>Validar y registrar entrega</button>
        </form>}
      </section>
    </>}
  </>;
}
