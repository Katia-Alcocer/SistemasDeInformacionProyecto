import React from 'react';
import {test,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import App from '../App.jsx';

const response=(status,data,message='OK')=>({status,ok:status<400,json:async()=>({data,message,error:null})});
const ficha={menor:{id_menor:7,nombres:'María Fernanda',apellido_paterno:'López',apellido_materno:'García',estatus:'ACTIVO'},hora_servidor:'08:15:00',fecha_operativa:'2026-10-21',ventana:{inicio:'08:00:00',fin_exclusivo:'09:00:00'},area_requerida:'CUNERO',autorizados:[],lesiones_previas:[],intentos:[],tratamientos:[],restricciones:[],recetas:[],insumos:[],insumos_revisados:true};
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

test('recepción busca por nombre, apellidos y coincidencias parciales sin distinguir acentos',async()=>{
  const fetchMock=vi.fn(async(path)=>{
    if(path.endsWith('/auth/me'))return response(200,{user:{nombre:'Recepción',rol:'RECEPCION'},csrfToken:'csrf'});
    if(path.includes('/recepcion/menores'))return response(200,[{id_menor:7,nombres:'María Fernanda',apellido_paterno:'López',apellido_materno:'García',estatus:'ACTIVO'},{id_menor:8,nombres:'María',apellido_paterno:'López',apellido_materno:'García',estatus:'ACTIVO'}]);
    return response(200,ficha);
  });
  vi.stubGlobal('fetch',fetchMock);render(<MemoryRouter initialEntries={['/recepcion']}><App/></MemoryRouter>);
  const input=await screen.findByPlaceholderText('Buscar por nombre o apellido...');
  await userEvent.type(input,'maria lopez');await userEvent.click(screen.getByRole('button',{name:'Buscar menor'}));
  expect(await screen.findByText('María Fernanda López García')).toBeTruthy();expect(screen.getByText('María López García')).toBeTruthy();
  expect(fetchMock.mock.calls.some(([url])=>String(url).includes('buscar=maria%20lopez'))).toBe(true);
  await userEvent.click(screen.getByText('María Fernanda López García'));
  expect(await screen.findByRole('heading',{name:'María Fernanda López'})).toBeTruthy();
});

test('limpiar búsqueda restablece el estado y muestra mensaje cuando no hay coincidencias',async()=>{
  const fetchMock=vi.fn(async(path)=>path.endsWith('/auth/me')?response(200,{user:{nombre:'Recepción',rol:'RECEPCION'},csrfToken:'csrf'}):response(200,[]));
  vi.stubGlobal('fetch',fetchMock);render(<MemoryRouter initialEntries={['/recepcion']}><App/></MemoryRouter>);
  const input=await screen.findByPlaceholderText('Buscar por nombre o apellido...');await userEvent.type(input,'inexistente');await userEvent.click(screen.getByRole('button',{name:'Buscar menor'}));
  expect(await screen.findByText('No se encontraron coincidencias.')).toBeTruthy();await userEvent.click(screen.getByRole('button',{name:'Limpiar'}));expect(input.value).toBe('');expect(screen.queryByText('No se encontraron coincidencias.')).toBeNull();
});

test('ADMIN comparte el mismo buscador de recepción',async()=>{
  const fetchMock=vi.fn(async(path)=>{
    if(path.endsWith('/auth/me'))return response(200,{user:{nombre:'Administración',rol:'ADMIN'},csrfToken:'csrf'});
    if(path.includes('/recepcion/menores'))return response(200,[{id_menor:9,nombres:'Fernanda',apellido_paterno:'García',apellido_materno:'López',estatus:'ACTIVO'}]);
    return response(200,ficha);
  });
  vi.stubGlobal('fetch',fetchMock);render(<MemoryRouter initialEntries={['/recepcion']}><App/></MemoryRouter>);
  const input=await screen.findByPlaceholderText('Buscar por nombre o apellido...');await userEvent.type(input,'garcia');await userEvent.click(screen.getByRole('button',{name:'Buscar menor'}));
  expect(await screen.findByText('Fernanda García López')).toBeTruthy();expect(fetchMock.mock.calls.some(([url])=>String(url).includes('/recepcion/menores'))).toBe(true);
});

test('recepción muestra las fotografías privadas del menor y sus personas autorizadas',async()=>{
  const withPhotos={...ficha,menor:{...ficha.menor,foto_disponible:true},autorizados:[{id_vinculo:4,id_persona:5,nombre:'Tutor ficticio',parentesco:'Madre',puede_recoger:true,restriccion_judicial:false,foto_disponible:true}]};
  const fetchMock=vi.fn(async(path)=>{
    if(path.endsWith('/auth/me'))return response(200,{user:{nombre:'Recepción',rol:'RECEPCION'},csrfToken:'csrf'});
    if(path.includes('/recepcion/menores'))return response(200,[{id_menor:7,nombres:'María Fernanda',apellido_paterno:'López',apellido_materno:'García',estatus:'ACTIVO'}]);
    return response(200,withPhotos);
  });
  vi.stubGlobal('fetch',fetchMock);render(<MemoryRouter initialEntries={['/recepcion']}><App/></MemoryRouter>);
  await userEvent.type(await screen.findByPlaceholderText('Buscar por nombre o apellido...'),'maria');await userEvent.click(screen.getByRole('button',{name:'Buscar menor'}));await userEvent.click(await screen.findByText('María Fernanda López García'));
  expect((await screen.findByAltText('Fotografía de María Fernanda')).getAttribute('src')).toBe('/api/v1/admin/menores/7/foto');
  expect(screen.getByAltText('Fotografía de Tutor ficticio').getAttribute('src')).toBe('/api/v1/personas/5/foto');
});
