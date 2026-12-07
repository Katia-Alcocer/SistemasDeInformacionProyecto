import React from 'react';
import {test,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup,fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import App from '../App.jsx';
import Documents from '../modules/menores/Documents.jsx';
import Autorizados from '../modules/menores/Autorizados.jsx';
const response=(status,data,message='Error')=>({status,ok:status<400,json:async()=>({data,message})});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
test('wizard crea expediente pendiente sin simular activación',async()=>{
  let created=false;
  const child={id_menor:7,codigo:'FICTICIO',nombres:'Menor ficticio',apellido_paterno:'Prueba',fecha_nacimiento:'2026-01-01',estatus:'PENDIENTE',documentos:[],historial_grupos:[]};
  const fetchMock=vi.fn(async(path,options)=>{
    if(path.endsWith('/auth/me'))return response(200,{user:{nombre:'Admin',rol:'ADMIN'},csrfToken:'token'});
    if(path.endsWith('/preinscripciones'))return response(200,[]);
    if(options?.method==='POST'){created=true;return response(201,child);}
    if(path.endsWith('/7'))return response(200,child);
    return response(200,created?[child]:[]);
  });vi.stubGlobal('fetch',fetchMock);
  render(<MemoryRouter initialEntries={['/expedientes']}><App/></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button',{name:'Nuevo expediente'}));
  expect(screen.getByRole('button',{name:'2. Documentos'}).disabled).toBe(true);
  await userEvent.type(screen.getByLabelText('Código'),'FICTICIO');
  await userEvent.type(screen.getByLabelText('Nombres'),'Menor ficticio');
  await userEvent.type(screen.getByLabelText('Apellido paterno'),'Prueba');
  fireEvent.change(screen.getByLabelText('Fecha de nacimiento'),{target:{value:'2026-01-01'}});
  await userEvent.click(screen.getByRole('button',{name:'Guardar datos'}));
  await screen.findByRole('heading',{name:'Datos del expediente'});
  expect(screen.getByRole('button',{name:'2. Documentos'}).disabled).toBe(false);
  const call=fetchMock.mock.calls.find(([,options])=>options?.method==='POST');
  expect(JSON.parse(call[1].body).estatus).toBeUndefined();
});
test('preinscripción muestra rechazo del intervalo sin confirmar registro',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(path,options)=>path.endsWith('/auth/me')?response(200,{user:{nombre:'Admin',rol:'ADMIN'},csrfToken:'token'}):options?.method==='POST'?response(422,null,'Fecha fuera de ventana de cuatro meses'):response(200,[])));
  render(<MemoryRouter initialEntries={['/preinscripciones']}><App/></MemoryRouter>);
  await screen.findByRole('heading',{name:/Nueva solicitud/});
  await userEvent.type(screen.getByLabelText('Nombre completo de la madre'),'Contacto ficticio');
  await userEvent.type(screen.getByLabelText(/Tel.fono/),'5550000000');
  fireEvent.change(screen.getByLabelText('Fecha probable de parto'),{target:{value:'2028-01-01'}});
  await userEvent.click(screen.getByRole('button',{name:'Guardar solicitud'}));
  expect(await screen.findByText('Fecha fuera de ventana de cuatro meses')).toBeTruthy();
});
test('RECEPCION filtra expedientes por nombre/apellido y por estado, activos por defecto',async()=>{
  const children=[
    {id_menor:1,codigo:'ACT-1',nombres:'María Fernanda',apellido_paterno:'López',apellido_materno:'García',fecha_nacimiento:'2024-01-01',estatus:'ACTIVO'},
    {id_menor:2,codigo:'BAJ-1',nombres:'Ana',apellido_paterno:'López',apellido_materno:'Soto',fecha_nacimiento:'2023-01-01',estatus:'BAJA'},
    {id_menor:3,codigo:'PEN-1',nombres:'Carlos',apellido_paterno:'Ramírez',apellido_materno:null,fecha_nacimiento:'2025-01-01',estatus:'PENDIENTE'},
  ];
  vi.stubGlobal('fetch',vi.fn(async path=>{
    if(path.endsWith('/auth/me'))return response(200,{user:{nombre:'Recepcionista',rol:'RECEPCION'},csrfToken:'token'});
    if(path.endsWith('/admin/menores'))return response(200,children);
    return response(200,[]);
  }));
  render(<MemoryRouter initialEntries={['/expedientes']}><App/></MemoryRouter>);
  const search=await screen.findByLabelText('Buscar por nombre o apellido');
  const status=screen.getByLabelText('Estado del expediente');
  expect(await screen.findByText('María Fernanda López')).toBeTruthy();
  expect(screen.queryByText('Ana López')).toBeNull();
  await userEvent.type(search,'LOPEZ');
  expect(screen.getByText('María Fernanda López')).toBeTruthy();
  await userEvent.selectOptions(status,'INACTIVO');
  expect(screen.getByText('Ana López')).toBeTruthy();
  expect(screen.queryByText('María Fernanda López')).toBeNull();
  await userEvent.clear(search);
  expect(screen.getByText('Carlos Ramírez')).toBeTruthy();
});
test('subida envía archivo binario y su tipo, no ruta privada ni JSON',async()=>{
  const fetchMock=vi.fn().mockResolvedValue(response(201,{id_documento:1}));vi.stubGlobal('fetch',fetchMock);
  const refresh=vi.fn().mockResolvedValue();
  render(<Documents child={{id_menor:7,documentos:[]}} refresh={refresh}/>);
  const file=new File(['%PDF-1.4\n%%EOF'],'acta.pdf',{type:'application/pdf'});
  await userEvent.upload(screen.getByLabelText('Archivo'),file);
  expect(screen.getByLabelText('Archivo').files).toHaveLength(1);
  // jsdom no sincroniza required con el FileList simulado de user-event.
  // Se verifica el archivo seleccionado y se dispara el submit del formulario.
  fireEvent.submit(screen.getByRole('button',{name:'Subir documento'}).closest('form'));
  await screen.findByText('Documento guardado. Revisa su contenido antes de validarlo.');
  expect(fetchMock.mock.calls[0][1].body).toBe(file);expect(fetchMock.mock.calls[0][1].headers['X-Document-Type']).toBe('ACTA_NACIMIENTO');
});
test('advierte vínculos existentes sobre el máximo y permite revocar permisos manualmente',async()=>{
  let links=Array.from({length:4},(_,i)=>({id_vinculo:i+1,id_persona:i+1,nombre:`Tutor ${i+1}`,tipo:'PRINCIPAL',parentesco:'Familiar',puede_recoger:true,restriccion_judicial:false,activo:true,vigente:true,foto_disponible:false}));
  const fetchMock=vi.fn(async(path,options)=>{
    if(path==='/api/v1/personas')return response(200,links.map(v=>({id_persona:v.id_persona,nombre:v.nombre,activo:true})));
    if(options?.method==='PATCH'){const id=Number(path.split('/').pop());links=links.map(v=>v.id_vinculo===id?{...v,puede_recoger:false}:v);return response(200,{});}
    if(path.endsWith('/autorizados'))return response(200,{autorizados:links,gafetes:[]});
    return response(200,{});
  });
  vi.stubGlobal('fetch',fetchMock);
  render(<Autorizados child={{id_menor:7,documentos:[]}} preinscripcion={null}/>);
  expect(await screen.findByText(/Este expediente tiene 4 personas autorizadas/)).toBeTruthy();
  await userEvent.click(screen.getAllByRole('button',{name:'Revocar permiso de recoger'})[0]);
  expect(await screen.findByText(/Este expediente tiene 3 personas autorizadas/)).toBeTruthy();
  expect(fetchMock.mock.calls.some(([path,options])=>path.endsWith('/autorizados/1')&&options?.method==='PATCH'&&JSON.parse(options.body).puede_recoger===false)).toBe(true);
});
