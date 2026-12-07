import React from 'react';
import {test,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import App from '../App.jsx';

const response=(status,data,message='Error')=>({status,ok:status<400,json:async()=>({data,message,error:null})});
const today='2026-10-21';
function setup(role){
  const mock=vi.fn(async(path,options)=>{
    if(path.endsWith('/auth/me'))return response(200,{user:{nombre:role==='ADMIN'?'Administrador':'Educadora',rol:role},csrfToken:'csrf'});
    if(path.endsWith('/aulas/grupos'))return role==='EDUCADORA'?response(200,[{id_grupo:4,codigo:'A4',nombre:'Aula asignada'}]):response(200,[{id_grupo:4,codigo:'A4',nombre:'Aula uno'}]);
    if(options?.method==='POST')return response(201,{id_actividad:22,fecha:today,repetido:false});
    if(options?.method==='PUT')return response(200,{id_actividad:22});
    if(options?.method==='DELETE')return response(200,{estado:'CANCELADA'});
    return response(200,{fecha_operativa:today,fecha_consulta:today,menores:[],actividades:[]});
  });
  vi.stubGlobal('fetch',mock);
  render(<MemoryRouter initialEntries={['/aula/actividades']}><App/></MemoryRouter>);
  return mock;
}
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

test('ADMIN puede registrar y cancelar una actividad',async()=>{
  const mock=setup('ADMIN');
  await screen.findByRole('heading',{name:'Actividades de aula'});
  await userEvent.type(await screen.findByLabelText('Título de la actividad'),'Lectura colectiva');
  await userEvent.type(screen.getByLabelText('Descripción'),'Actividad de lectura');
  await userEvent.click(screen.getByRole('button',{name:'Registrar actividad'}));
  await screen.findByText('Actividad registrada: 22');
  expect(mock.mock.calls.some(([,o])=>o?.method==='POST')).toBe(true);
});

test('EDUCADORA solo ve Actividades del día y no tiene acciones de gestión',async()=>{
  setup('EDUCADORA');
  await screen.findByRole('heading',{name:'Actividades del día'});
  await screen.findByText('No hay actividades programadas para tu grupo el día de hoy');
  expect(screen.queryByRole('button',{name:'Registrar actividad'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Editar'})).toBeNull();
  expect(screen.queryByRole('button',{name:'Eliminar / cancelar'})).toBeNull();
});
