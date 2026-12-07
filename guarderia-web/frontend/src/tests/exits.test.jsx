import React from 'react';
import {test,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import App from '../App.jsx';
const response=(status,data,message='Error')=>({status,ok:status<400,json:async()=>({data,message,error:status>=400?{code:'REJECTED'}:null})});
const summary={fecha:'2026-10-21',ingreso_at:'2026-10-21 14:15:00',actividades:[],alimentacion:[],medicamentos:[],enfermeria:[]};
const attendance={id_asistencia:80,id_menor:7,codigo:'FICTICIO',nombres:'Menor ficticio',apellido_paterno:'Prueba'};
function setup(writer,extra={},attendances=[attendance]){let delivered=false;const mock=vi.fn(async(path,options)=>{
  if(path.endsWith('/auth/me'))return response(200,{user:{nombre:'Recepción',rol:'RECEPCION'},csrfToken:'csrf'});
  if(options?.method==='POST'){const result=await writer(options);if(result.ok)delivered=true;return result;}
  if(path.endsWith('/recepcion/salidas'))return response(200,{fecha_operativa:'2026-10-21',ventana:{inicio:'15:00:00',fin_exclusivo:'16:00:00'},asistencias:attendances});
  return response(200,{fecha_operativa:'2026-10-21',hora_servidor:'15:30:00',asistencia:attendance,autorizados:[{id_vinculo:4,nombre:'Persona ficticia',tipo:'PRINCIPAL',parentesco:'Familiar'}],resumen:summary,entrega:delivered?{id_entrega:22,identidad_receptor:{nombre:'Persona ficticia'},resumen_diario:summary,entregado_at:'2026-10-21 21:30:00',id_usuario:2}:null,...extra});
});vi.stubGlobal('fetch',mock);render(<MemoryRouter initialEntries={['/salidas']}><App/></MemoryRouter>);return mock;}
async function select(){await screen.findByRole('option',{name:'FICTICIO · Menor ficticio Prueba'});await userEvent.selectOptions(screen.getByLabelText('Asistencia para entrega'),'80');await screen.findByLabelText('Persona autorizada que recoge');}
async function fill(){await userEvent.selectOptions(screen.getByLabelText('Persona autorizada que recoge'),'4');await userEvent.click(screen.getByLabelText('Cotejé la identidad con la persona autorizada seleccionada'));await userEvent.click(screen.getByLabelText('Confirmo la entrega del menor a esa persona'));await userEvent.type(screen.getByLabelText('Observaciones de entrega'),'Identidad y autorización cotejadas');}
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
test('salida exige vínculo, identidad y entrega; muestra resumen sin inventar hora cliente',async()=>{
  const mock=setup(async()=>response(201,{id_entrega:22,tardia:false}));await select();expect(screen.getByLabelText('Persona autorizada que recoge').required).toBe(true);expect(screen.getByLabelText('Cotejé la identidad con la persona autorizada seleccionada').checked).toBe(false);expect(screen.getByLabelText('Confirmo la entrega del menor a esa persona').required).toBe(true);
  await fill();await userEvent.click(screen.getByRole('button',{name:'Validar y registrar entrega'}));await screen.findByRole('heading',{name:'Entrega confirmada'});const post=mock.mock.calls.find(([,o])=>o?.method==='POST');expect(JSON.parse(post[1].body)).toMatchObject({id_asistencia:80,id_vinculo:4,identidad_verificada:true,confirmacion:true,codigo_gafete:null});expect(JSON.parse(post[1].body).hora_salida).toBeUndefined();
});
test('rechazo conserva formulario y no presenta entrega confirmada',async()=>{
  setup(async()=>response(422,{rechazada:true},'La persona tiene restricción judicial vigente'));await select();await fill();await userEvent.click(screen.getByRole('button',{name:'Validar y registrar entrega'}));await screen.findByText('La persona tiene restricción judicial vigente');expect(screen.queryByRole('heading',{name:'Entrega confirmada'})).toBeNull();expect(screen.getByLabelText('Persona autorizada que recoge').value).toBe('4');
});
test('fallo de red conserva clave para reintento y muestra retardo pendiente',async()=>{
  let n=0;const mock=setup(async()=>{if(++n===1)throw new Error('Red interrumpida');return response(201,{id_entrega:22,tardia:true});});await select();await fill();await userEvent.click(screen.getByRole('button',{name:'Validar y registrar entrega'}));await screen.findByText('Red interrumpida');await userEvent.click(screen.getByRole('button',{name:'Validar y registrar entrega'}));await screen.findByText('Entrega registrada: 22 · Retardo pendiente de revisión');const posts=mock.mock.calls.filter(([,o])=>o?.method==='POST');expect(posts).toHaveLength(2);expect(posts[0][1].headers['Idempotency-Key']).toBe(posts[1][1].headers['Idempotency-Key']);
});
test('selección urgente se envía además del vínculo y cotejos de identidad',async()=>{
 const mock=setup(async()=>response(201,{id_entrega:22,tardia:false}),{recolecciones:[{id_alerta:77,estado:'PENDIENTE'}]});await select();await fill();await userEvent.selectOptions(screen.getByLabelText('Solicitud urgente de enfermería (opcional)'),'77');await userEvent.click(screen.getByRole('button',{name:'Validar y registrar entrega'}));await screen.findByRole('heading',{name:'Entrega confirmada'});expect(JSON.parse(mock.mock.calls.find(([,o])=>o?.method==='POST')[1].body)).toMatchObject({id_alerta_recoleccion:77,id_vinculo:4,identidad_verificada:true,confirmacion:true});
});
test('salida muestra las fotografías del menor y de la persona seleccionada',async()=>{
 setup(async()=>response(201,{id_entrega:22,tardia:false}),{asistencia:{...attendance,foto_disponible:true},autorizados:[{id_vinculo:4,id_persona:5,nombre:'Persona ficticia',tipo:'PRINCIPAL',parentesco:'Familiar',foto_disponible:true}]});
 await select();expect(screen.getAllByText('Persona ficticia · PRINCIPAL · Familiar')).toHaveLength(2);expect((await screen.findByAltText('Fotografía del menor Menor ficticio')).getAttribute('src')).toBe('/api/v1/admin/menores/7/foto');
 await userEvent.selectOptions(screen.getByLabelText('Persona autorizada que recoge'),'4');
 expect((await screen.findByAltText('Fotografía de Persona ficticia')).getAttribute('src')).toBe('/api/v1/personas/5/foto');
});
test('resume alimentación, medicamentos e incidentes con sus estados para informar a la familia',async()=>{
 const dailySummary={...summary,actividades:[{id_actividad:1,titulo:'Lectura',descripcion:'Cuento grupal',observaciones:'Participó'}],alimentacion:[{tipo_comida:'COMIDA',racion:'NADA',observaciones:'No quiso comer',registrado_at:'2026-10-21 18:00:00'}],medicamentos:[{id_administracion:2,medicamento:'Jarabe',estado:'OMITIDA',resultado:'NO_QUISO',motivo_resultado:'No quiso tomarlo',hora:'12:00:00',dosis:'5',unidad:'ml',observaciones:'Se informó a enfermería',resuelta_at:'2026-10-21 19:00:00'}],enfermeria:[{id_atencion:3,tipo_incidente:'CAIDA',motivo:'Golpe leve',acciones:'Se aplicó hielo',observaciones:'Sin lesión visible',atendido_at:'2026-10-21 19:10:00',requiere_recoleccion:1}]};
 setup(async()=>response(201,{}),{resumen:dailySummary});
 await select();
 expect(screen.getByText('Información del día para informar a la familia')).toBeTruthy();
 expect(screen.getByText('Comida: No consumió')).toBeTruthy();
 expect(screen.getByText(/Estado: No administrado: No quiso/)).toBeTruthy();
 expect(screen.getByText('Motivo: No quiso tomarlo')).toBeTruthy();
 expect(screen.getByText('CAIDA · 2026-10-21 19:10:00 UTC')).toBeTruthy();
 expect(screen.getByText('Acciones realizadas: Se aplicó hielo')).toBeTruthy();
 expect(screen.getByText(/se requiere contactar a la familia para recoger al menor/i)).toBeTruthy();
});
test('explica cuando no hay asistencias aceptadas y deshabilita el selector de salidas',async()=>{
 setup(async()=>response(201,{}),{},[]);
 await screen.findByText(/No hay asistencias aceptadas para la fecha operativa 2026-10-21/);
 const selector=await screen.findByLabelText('Asistencia para entrega');
 expect(selector.disabled).toBe(true);
 expect(selector.querySelector('option').textContent).toBe('Sin asistencias aceptadas hoy');
});
