import React from 'react';
import {afterEach,expect,test,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PhotoUploader from '../components/PhotoUploader.jsx';

afterEach(()=>{cleanup();vi.unstubAllGlobals();});

test('carga una foto por la API privada y muestra la imagen disponible',async()=>{
  const saved=vi.fn(),fetchMock=vi.fn(async()=>({status:201,ok:true,json:async()=>({data:{actualizada:true}})}));
  vi.stubGlobal('fetch',fetchMock);
  render(<PhotoUploader endpoint="/admin/menores/7/foto" label="Fotografía del menor" available onSaved={saved}/>);
  expect(screen.getByAltText('Fotografía del menor').getAttribute('src')).toBe('/api/v1/admin/menores/7/foto');
  const file=new File([Uint8Array.from([255,216,255,1,2,3,4,5,6,7,255,217])],'menor.jpg',{type:'image/jpeg'});
  const input=screen.getByLabelText('Archivo de fotografía');await userEvent.upload(input,file);expect(input.files).toHaveLength(1);
  fireEvent.submit(screen.getByRole('button',{name:'Actualizar fotografía'}).closest('form'));
  await waitFor(()=>expect(saved).toHaveBeenCalledOnce());
  expect(fetchMock).toHaveBeenCalledWith('/api/v1/admin/menores/7/foto',expect.objectContaining({method:'POST',body:file,headers:expect.objectContaining({'Content-Type':'image/jpeg'})}));
});
