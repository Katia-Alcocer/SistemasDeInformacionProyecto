import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import {createDatabase} from '../src/config/database.js';

const args=new Set(process.argv.slice(2));
const seed=Number(process.env.SEED_VERSION||20261206);
let state=seed>>>0;
function random(){state=(state*1664525+1013904223)>>>0;return state/4294967296;}
function pick(values){return values[Math.floor(random()*values.length)];}
function uuid(){return crypto.randomUUID();}
function dateOffset(days){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  const date=new Date(Date.UTC(Number(values.year),Number(values.month)-1,Number(values.day)+days));
  return date.toISOString().slice(0,10);
}
function monthFirst(offset){const d=new Date();d.setUTCHours(12,0,0,0);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+offset);return d.toISOString().slice(0,10);}
function monthEnd(offset){const d=new Date(monthFirst(offset)+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(0);return d.toISOString().slice(0,10);}
function isWeekday(date){const d=new Date(date+'T12:00:00Z').getUTCDay();return d!==0&&d!==6;}
function curpLike(first,paterno,materno,offset,index){
  const letters=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z]/g,'');
  const name=letters(first),a=letters(paterno),b=letters(materno);
  const date=new Date();date.setUTCDate(date.getUTCDate()+offset);
  const sex=index%2?'H':'M';
  const digits=String(date.getUTCFullYear()).slice(-2)+String(date.getUTCMonth()+1).padStart(2,'0')+String(date.getUTCDate()).padStart(2,'0');
  const tail=String((index+17)%100).padStart(2,'0');
  return (a[0]||'X')+(b[0]||'X')+(name[0]||'X')+(a[1]||'X')+digits+sex+'DF'+(a[2]||'X')+(name[1]||'R')+(b[1]||'Z')+tail;
}

if(!args.has('--allow-local'))throw new Error('Agrega --allow-local; el seeder está limitado al entorno Docker local.');
if(process.env.DB_HOST!== 'mysql'||process.env.DB_NAME!=='guarderia')throw new Error(`Destino rechazado: DB_HOST=${process.env.DB_HOST||'vacío'}, DB_NAME=${process.env.DB_NAME||'vacío'}`);
const password=process.env.SEED_PASSWORD;
if(!password||password.length<12||password.length>72)throw new Error('Configura SEED_PASSWORD con 12 a 72 caracteres mediante el entorno.');

const pool=createDatabase();
const counts={};
async function before(table){const [r]=await pool.execute(`SELECT COUNT(*) total FROM ${table}`);return r[0].total;}
async function after(table){const [r]=await pool.execute(`SELECT COUNT(*) total FROM ${table}`);counts[table]=(r[0].total-(counts[table]||0));}
async function ensureActivityStatus(){
  const [columns]=await pool.execute("SELECT COUNT(*) total FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='actividades_aula' AND column_name='estado'");
  if(!columns[0].total)throw new Error('Aplica primero la migración 015_actividades_administradas.sql.');
}
async function ensureComedorTables(){
  const [tables]=await pool.execute("SELECT COUNT(*) total FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('ingredientes_comedor','platillos_comedor')");
  if(tables[0].total!==2)throw new Error('Aplica primero la migración 006_comedor.sql.');
  const [dishColumn]=await pool.execute("SELECT COUNT(*) total FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='registros_alimentacion' AND column_name='id_platillo'");
  if(!dishColumn[0].total)throw new Error('Aplica primero la migración 006_comedor.sql.');
}
async function insert(sql,params=[]){const [r]=await pool.execute(sql,params);return r.insertId;}
async function one(sql,params=[]){const [r]=await pool.execute(sql,params);return r[0];}

try{
  await ensureActivityStatus();
  await ensureComedorTables();
  const [seedMarker]=await pool.execute("SELECT id_evento FROM auditoria_eventos WHERE entidad='seeders' AND entidad_id=? AND accion='APLICAR_REALISTA'",[seed]);
  if(seedMarker.length){
    console.log('Seeder local ya aplicado; no se realizaron cambios.');
  }else{
  const initial={};
  for(const table of ['usuarios','grupos','menores','preinscripciones','personas','asignaciones_educadoras','historial_grupos','gafetes','intentos_ingreso','asistencias','actividades_aula','participaciones_actividad','recetas','tratamientos','tipos_insumo','insumos_menor','movimientos_insumo','restricciones_alimentarias','atenciones_enfermeria','mediciones','entregas','retardos','cuotas','pagos','prorrogas'])initial[table]=await before(table);

  const hash=await bcrypt.hash(password,12);
  const roleRows=await pool.execute('SELECT id_rol,codigo FROM roles');
  const roles=Object.fromEntries(roleRows[0].map(r=>[r.codigo,r.id_rol]));

  const administrators=[
    ['Mariana Fernanda López García','mariana.lopez@example.com'],
    ['Alejandro Gabriel Mendoza Torres','alejandro.mendoza@example.com']
  ];
  const receptionists=[
    ['Laura Patricia Ramírez Soto','laura.ramirez@example.com'],
    ['Carmen Leticia Flores Peña','carmen.flores@example.com']
  ];
  const nurses=[
    ['Dra. Sofía Guadalupe Castillo Ruiz','sofia.castillo@example.com'],
    ['Elena Alejandra Navarro Vega','elena.navarro@example.com']
  ];
  const teachers=[
    ['Daniela Alejandra Hernández Ruiz','daniela.hernandez@example.com'],
    ['Andrea Martínez Castillo','andrea.martinez@example.com'],
    ['Gabriela Sánchez Morales','gabriela.sanchez@example.com'],
    ['Patricia Ramírez Torres','patricia.ramirez@example.com'],
    ['Mónica Isabel Reyes Díaz','monica.reyes@example.com'],
    ['Fernanda Guadalupe López Ortiz','fernanda.lopez@example.com'],
    ['Valeria Carolina Moreno Ibarra','valeria.moreno@example.com'],
    ['Karla Daniela Jiménez Luna','karla.jimenez@example.com'],
    ['Paulina Alejandra Rojas Campos','paulina.rojas@example.com'],
    ['Lizbeth Mariana Cruz Salazar','lizbeth.cruz@example.com']
  ];

  const accountIds={};
  async function createAccount(role,nombre,email){
    let user=await one('SELECT u.id_usuario FROM usuarios u JOIN roles r USING(id_rol) WHERE r.codigo=? AND u.email=?',[role,email]);
    if(!user){
      await pool.execute('INSERT IGNORE INTO usuarios(id_rol,nombre,email,password_hash,activo) VALUES (?,?,?,?,1)',[roles[role],nombre,email,hash]);
      user=await one('SELECT u.id_usuario FROM usuarios u WHERE u.email=?',[email]);
    }else if(email.endsWith('@example.com')){
      await pool.execute('UPDATE usuarios SET password_hash=? WHERE id_usuario=?',[hash,user.id_usuario]);
    }
    accountIds[email]=user?.id_usuario;
  }
  for(const [nombre,email]of administrators)await createAccount('ADMIN',nombre,email);
  for(const [nombre,email]of receptionists)await createAccount('RECEPCION',nombre,email);
  for(const [nombre,email]of nurses)await createAccount('ENFERMERIA',nombre,email);
  for(const [nombre,email]of teachers)await createAccount('EDUCADORA',nombre,email);

  const adminId=accountIds[administrators[0][1]],nurseId=accountIds[nurses[0][1]],receptionId=accountIds[receptionists[0][1]];
  const categories=await pool.execute('SELECT id_categoria,codigo FROM categorias_edad');
  const categoryMap=Object.fromEntries(categories[0].map(r=>[r.codigo,r.id_categoria]));

  const groupSpecs=[
    ['NIDO-A','Nido Aurora', 'G0',12],['NIDO-B','Nido Brisa','G0',12],
    ['MATE-A','Pequeños Exploradores','G1',14],['MATE-B','Semillitas','G1',14],
    ['PRE-1A','Preescolar Primer Año A','G2',16],['PRE-1B','Preescolar Primer Año B','G2',16],
    ['PRE-2A','Preescolar Segundo Año A','G3',18],['PRE-2B','Preescolar Segundo Año B','G3',18]
  ];
  const groups=[];
  for(let i=0;i<groupSpecs.length;i++){
    const [code,nombre,category,capacity]=groupSpecs[i];
    await pool.execute('INSERT IGNORE INTO grupos(id_categoria,codigo,nombre,capacidad,activo) VALUES (?,?,?,?,1)',[categoryMap[category],code,nombre,capacity]);
    const group=await one('SELECT id_grupo,id_categoria,codigo,nombre,capacidad FROM grupos WHERE codigo=?',[code]);
    groups.push(group);
  }
  for(let i=0;i<groups.length;i++){
    const teacher=teachers[i%teachers.length];
    const teacherId=accountIds[teacher[1]];
    const exists=await one('SELECT id_asignacion FROM asignaciones_educadoras WHERE id_grupo=? AND id_usuario=? AND fecha_inicio<=? AND (fecha_fin IS NULL OR fecha_fin>=?)',[groups[i].id_grupo,teacherId,dateOffset(-240),dateOffset(-240)]);
    if(!exists)await pool.execute('INSERT INTO asignaciones_educadoras(id_grupo,id_usuario,responsable,fecha_inicio) VALUES (?,?,1,?)',[groups[i].id_grupo,teacherId,dateOffset(-240)]);
  }

  const preinscriptions=[
    ['Monserrat Hernández','5550101031','monserrat.hernandez@example.com','Estrella'],
    ['Jorge Alberto Ibarra','5550101042','jorge.ibarra@example.com','Mateo'],
    ['Paulina García','5550101053','paulina.garcia@example.com','Renata'],
    ['Sergio Emmanuel Paredes','5550101064','sergio.paredes@example.com','Santiago'],
    ['Liliana Beatriz Vargas','5550101075','liliana.vargas@example.com','Emilio'],
    ['Hugo Fernando Reyes','5550101086','hugo.reyes@example.com','Daniel'],
    ['Alejandra Patricia Solís','5550101097','alejandra.solis@example.com','Valentina'],
    ['Ricardo Andrés Zamora','5550101108','ricardo.zamora@example.com','Leonardo'],
    ['María Fernanda Cuevas','5550101119','maria.cuevas@example.com','Camila'],
    ['Carlos Ernesto Ocampo','5550101120','carlos.ocampo@example.com','Sebastián'],
    ['Diana Laura Méndez','5550101131','diana.mendez@example.com','Mía'],
    ['Óscar Iván Aguilar','5550101142','oscar.aguilar@example.com','Nicolás']
  ];
  for(let i=0;i<preinscriptions.length;i++){
    const [name,phone,email,baby]=preinscriptions[i];
    const exists=await one('SELECT id_preinscripcion FROM preinscripciones WHERE email_contacto=?',[email]);
    if(!exists)await pool.execute('INSERT INTO preinscripciones(nombre_contacto,telefono_contacto,email_contacto,fecha_probable_parto,posible_nombre_bebe,fecha_solicitud,estado,observaciones) VALUES (?,?,?,?,?,?,?,?)',[name,phone,email,dateOffset(30+i*7),baby,dateOffset(-30-i),i%5===0?'EN_ESPERA':i%4===0?'CONFIRMADA':'PENDIENTE','Solicitud recibida para conocer el proceso de inscripción y visitar el plantel.']);
  }

  const firstNames=['Santiago','Valentina','Emiliano','Camila','Mateo','Regina','Sebastián','Mariana','Leonardo','Emma','Nicolás','Mía','Diego','Elena','Alejandro','Renata','Iker','Lucía','Gabriel','Ximena'];
  const paternal=['Mendoza','García','Torres','Ramírez','Rodríguez','Sánchez','Castillo','Flores','Hernández','Moreno','Vargas','Jiménez','Pérez','Ruiz','Navarro','Ibarra'];
  const maternal=['López','Ramos','Díaz','Cruz','Reyes','Aguilar','Paredes','Salazar','Campos','Soto','Morales','Vega','Cabrera','Núñez','Silva','Herrera'];
  const parentNames=['Mariana López García','Carlos Alberto Mendoza Torres','Patricia Hernández Ruiz','Ricardo Sánchez Morales','Andrea Castillo Flores','Mauricio Ramírez Paredes','Daniela Reyes Soto','Fernando Vargas Ibarra','Gabriela Moreno Díaz','Javier Aguilar Campos'];
  const childIds=[],childGroups=new Map();

  for(let i=0;i<96;i++){
    const group=groups[i%groups.length];
    const first=firstNames[i%firstNames.length],paterno=paternal[(i*7)%paternal.length],materno=maternal[(i*5)%maternal.length];
    const code=`GDL-${String(2024+i).slice(-4)}-${String(i+1).padStart(3,'0')}`;
    let child=await one('SELECT id_menor FROM menores WHERE codigo=?',[code]);
    const birthRandom=random();
    if(!child){
      const categoryIndex=group.codigo.startsWith('NIDO')?0:group.codigo.startsWith('MATE')?1:group.codigo==='PRE-1A'||group.codigo==='PRE-1B'?2:3;
      const ageMonths=[8,18,30,42][categoryIndex]+(i%5);
      const birth=dateOffset(-ageMonths*30-birthRandom*25);
      const curp=curpLike(first,paterno,materno,-ageMonths*30,i);
      const id=await insert("INSERT INTO menores(codigo,nombres,apellido_paterno,apellido_materno,fecha_nacimiento,curp,registro_civil_validado,estatus,fecha_alta,requerimientos_insumos_revisados) VALUES (?,?,?,?,?,?,?,?,?,1)",[code,first,paterno,materno,birth,curp,1,'ACTIVO',dateOffset(-180-i%20)]);
      child={id_menor:id};
    }
    childIds.push(child.id_menor);childGroups.set(child.id_menor,group);
    const history=await one('SELECT id_historial FROM historial_grupos WHERE id_menor=? AND id_grupo=?',[child.id_menor,group.id_grupo]);
    if(!history)await pool.execute('INSERT INTO historial_grupos(id_menor,id_grupo,fecha_inicio,motivo) VALUES (?,?,?,?)',[child.id_menor,group.id_grupo,dateOffset(-180-i%20),'Ingreso regular y ubicación vigente dentro del grupo.']);

    const email=`familia.${String(i+1).padStart(3,'0')}@example.com`;
    let person=await one('SELECT id_persona FROM personas WHERE email=?',[email]);
    if(!person){
      const id=await insert('INSERT INTO personas(nombre,telefono,email,tipo_identificacion,identificacion_referencia,activo) VALUES (?,?,?,?,?,1)',[parentNames[i%parentNames.length],`555${String(1200+i).padStart(7,'0')}`,email,'INE',`ID-FICT-${String(i+1).padStart(4,'0')}`]);
      person={id_persona:id};
    }
    const link=await one('SELECT id_vinculo FROM menor_persona WHERE id_menor=? AND id_persona=?',[child.id_menor,person.id_persona]);
    if(!link)await pool.execute("INSERT INTO menor_persona(id_menor,id_persona,tipo,parentesco,puede_recoger,fecha_inicio) VALUES (?,?, 'PRINCIPAL', 'Madre o padre',1,?)",[child.id_menor,person.id_persona,dateOffset(-180-i%20)]);

    const badge=await one('SELECT id_gafete FROM gafetes WHERE id_menor=?',[child.id_menor]);
    if(!badge){
      const codeHash=crypto.createHash('sha256').update(`${uuid()}-${child.id_menor}`).digest('hex');
      await pool.execute('INSERT INTO gafetes(id_menor,numero,codigo_hash,estado,fecha_emision) VALUES (?,?,?,\'ACTIVO\',?)',[child.id_menor,1,codeHash,dateOffset(-180)]);
    }
  }

  const supplyTypes=[];
  for(const [name,unit]of [['Pañales','pieza'],['Leche especial','ml'],['Cambio de ropa','juego'],['Cobija','pieza']]){
    await pool.execute('INSERT IGNORE INTO tipos_insumo(nombre,unidad,activo) VALUES (?,?,1)',[name,unit]);
  }
  const types=await pool.execute('SELECT id_tipo_insumo,nombre FROM tipos_insumo');
  for(const type of types[0]){
    if(type.nombre==='Pañales'||type.nombre==='Leche especial'||type.nombre==='Cobija'){
      for(let i=0;i<childIds.length;i+=3){
        const id=childIds[i];const exists=await one('SELECT id_insumo_menor FROM insumos_menor WHERE id_menor=? AND id_tipo_insumo=?',[id,type.id_tipo_insumo]);
        if(!exists){
          const amount=type.nombre==='Leche especial'?720+Math.floor(random()*420):type.nombre==='Pañales'?24+Math.floor(random()*30):1;
          const rate=type.nombre==='Leche especial'?180:type.nombre==='Pañales'?4:1;
          const insumo=await insert('INSERT INTO insumos_menor(id_menor,id_tipo_insumo,cantidad_actual,consumo_diario_estimado,cantidad_requerida_ingreso,obligatorio,activo,observaciones) VALUES (?,?,?,?,1,1,1,?)',[id,type.id_tipo_insumo,amount,rate,amount*.25,'Existencia revisada por recepción y educadora.']);
          await pool.execute('INSERT INTO movimientos_insumo(id_insumo_menor,tipo,cantidad_delta,saldo_resultante,id_usuario,registrado_at,motivo) VALUES (?,?,?,?,?,?,?)',[insumo,'ENTRADA',amount,amount,receptionId,dateOffset(-120)+' 09:10:00','Carga inicial y registro de inventario.']);
        }
      }
    }
  }

  for(let i=0;i<75;i++){
    const date=dateOffset(-75+i);
    if(!isWeekday(date))continue;
    for(let j=0;j<childIds.length;j++){
      if(random()>0.82)continue;
      const child=childIds[j];
      const existing=await one('SELECT id_asistencia FROM asistencias WHERE id_menor=? AND fecha=?',[child,date]);
      if(existing)continue;
      const minute=8+(j%5),second=5+(j%50);
      const intent=await insert('INSERT INTO intentos_ingreso(id_menor,id_usuario,intento_at,resultado,nombre_acompanante,parentesco_acompanante,sintomas,observaciones) VALUES (?,?,?,\'ACEPTADO\',?,?,?,?)',[child,receptionId,`${date} ${String(minute).padStart(2,'0')}:${String(second).padStart(2,'0')}:00`,pick(parentNames),'Madre o padre',0,'Ingreso realizado sin novedades observables.']);
      await pool.execute('INSERT INTO inspecciones(id_intento,realizada_at,tiene_lesiones,presenta_sintomas,area,observaciones) VALUES (?, ?,0,0,\'GENERAL\',?)',[intent,`${date} ${String(minute).padStart(2,'0')}:${String(second+1).padStart(2,'0')}:00`,pick(['Revisión realizada sin hallazgos relevantes.','El menor ingresó acompañado y con buen estado general.','Sin cambios visibles en la revisión de ingreso.'])]);
      await pool.execute('INSERT INTO asistencias(id_menor,id_intento,fecha,ingreso_at) VALUES (?,?,?,?)',[child,intent,date,`${date} ${String(minute).padStart(2,'0')}:${String(second).padStart(2,'0')}:00`]);
    }
  }

  const activityTitles=[
    'Reconocimiento de colores primarios','Exploración de texturas naturales','Identificación de las emociones',
    'Lectura del cuento El monstruo de colores','Clasificación de figuras geométricas','Circuito de coordinación motriz',
    'Germinación de semillas de frijol','Creación de figuras con plastilina','Conteo de objetos del uno al diez',
    'Reconocimiento de las vocales','Mural de las estaciones del año','Juego de integración por equipos',
    'Construcción con bloques de madera','Expresión corporal con música','Experimentación con burbujas',
    'Observación de plantas del jardín','Recorrido sensorial por el aula','Dibujo libre de la familia'
  ];
  const activityDescriptions=[
    'Los niños identificaron colores mediante tarjetas ilustradas y clasificaron objetos del salón.',
    'Se exploraron texturas con algodón, papel lija y hojas, describiendo las sensaciones encontradas.',
    'La actividad promovió identificar emociones básicas y conversar sobre experiencias cotidianas.',
    'Se realizó una lectura grupal y se conversó sobre las respuestas de los personajes.',
    'Las figuras se clasificaron por forma, tamaño y color antes de construir modelos sencillos.',
    'Los participantes recorrieron estaciones con salto, equilibrio y lanzamiento suave.'
  ];
  const activityIds=[];
  for(const group of groups){
    for(let i=-70;i<=30;i++){
      if(i!==0&&(i%8!==0))continue;
      const date=dateOffset(i);
      if(!isWeekday(date)&&i>0)continue;
      const title=pick(activityTitles);
      const exists=await one('SELECT id_actividad FROM actividades_aula WHERE id_grupo=? AND fecha=? AND titulo=?',[group.id_grupo,date,title]);
      if(exists){
        const activity=await one('SELECT id_actividad,id_grupo,fecha,estado FROM actividades_aula WHERE id_grupo=? AND fecha=? AND titulo=?',[group.id_grupo,date,title]);
        activityIds.push(activity);continue;
      }
      const stateValue=i===0&&random()<0.08?'CANCELADA':i<0&&random()<0.12?'CANCELADA':'DISPONIBLE';
      const id=await insert('INSERT INTO actividades_aula(id_grupo,fecha,titulo,descripcion,id_educadora,estado) VALUES (?,?,?,?,?,?)',[group.id_grupo,date,title,pick(activityDescriptions),adminId,stateValue]);
      activityIds.push({id_actividad:id,id_grupo:group.id_grupo,fecha:date,estado:stateValue});
    }
  }
  for(const activity of activityIds){
    if(!activity.id_actividad||activity.fecha>dateOffset(0)||activity.estado==='CANCELADA')continue;
    const attendances=await pool.execute('SELECT a.id_asistencia,c.id_menor FROM asistencias a JOIN menores c USING(id_menor) JOIN historial_grupos h USING(id_menor) WHERE h.id_grupo=? AND h.fecha_inicio<=? AND (h.fecha_fin IS NULL OR h.fecha_fin>=?) AND a.fecha=? ORDER BY RAND() LIMIT 6',[activity.id_grupo,activity.fecha,activity.fecha,activity.fecha]);
    for(const attendance of attendances[0]){
      await pool.execute('INSERT IGNORE INTO participaciones_actividad(id_actividad,id_asistencia,observaciones) VALUES (?,?,?)',[activity.id_actividad,attendance.id_asistencia,pick(['Participó activamente y compartió materiales con sus compañeros.','Mostró interés y respondió a las indicaciones del adulto acompañante.','Requirió apoyo breve para organizar los materiales de la actividad.','Identificó correctamente los conceptos trabajados durante la sesión.','Colaboró con el grupo y expresó ideas propias con mayor seguridad.'])]);
    }
  }

  const ingredientNames=['Arroz integral','Calabacita','Zanahoria','Brócoli','Pollo deshebrado','Frijoles bayos','Manzana','Naranja','Pera','Avena','Yogur natural','Espinaca'];
  for(const name of ingredientNames){
    await pool.execute('INSERT IGNORE INTO ingredientes_comedor(nombre,registrado_por) VALUES (?,?)',[name,nurseId]);
  }
  const dishNames=['Arroz con verduras','Pollo deshebrado con calabacita','Crema suave de zanahoria','Ensalada de pera y manzana','Avena con fruta','Sopa de frijoles bayos','Fruta de temporada'];
  for(const name of dishNames){
    await pool.execute('INSERT IGNORE INTO platillos_comedor(nombre,ingredientes,registrado_por) VALUES (?,?,?)',[name,JSON.stringify([pick(ingredientNames),pick(ingredientNames)]),nurseId]);
  }
  const dishes=await pool.execute('SELECT id_platillo,nombre FROM platillos_comedor');
  const recentAttendances=await pool.execute('SELECT id_asistencia,id_menor,fecha FROM asistencias WHERE fecha>=? ORDER BY fecha DESC LIMIT 2600',[dateOffset(-60)]);
  let mealCount=0;
  for(const attendance of recentAttendances[0]){
    if(random()>0.75)continue;
    const exists=await one('SELECT id_registro FROM registros_alimentacion WHERE id_asistencia=? AND tipo_comida=?',[attendance.id_asistencia,'Comida']);
    if(exists)continue;
    const dish=pick(dishes[0]);
    await pool.execute('INSERT INTO registros_alimentacion(id_asistencia,tipo_comida,racion,observaciones,id_usuario,id_platillo) VALUES (?,\'Comida\',?,?,?,?)',[attendance.id_asistencia,pick(['COMPLETA','TRES_CUARTOS','MEDIA','CUARTO']),pick(['Comió con buena disposición.','Aceptó la preparación y pidió repetir verduras.','Requirió acompañamiento al inicio de la comida.','Terminó su porción y bebió agua durante la comida.']),nurseId,dish.id_platillo]);
    mealCount++;
  }

  const medicineNames=['Salbutamol','Ibuprofeno','Amoxicilina','Paracetamol','Loratadina'];
  for(let i=0;i<20;i++){
    const child=childIds[(i*7)%childIds.length];
    const consult=dateOffset(-30+i%25);
    const exists=await one('SELECT id_receta FROM recetas WHERE id_menor=? AND fecha_consulta=?',[child,consult]);
    if(exists)continue;
    const recipe=await insert('INSERT INTO recetas(id_menor,nombre_medico,cedula_profesional,fecha_consulta,vigencia_inicio,vigencia_fin,permite_convivencia,diagnostico,ruta_documento,verificada_por,verificada_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',[child,pick(['Dra. Gabriela Ruiz','Dr. Fernando Calderón','Dra. Laura Sánchez']),`SYN-${String(i+100).padStart(6,'0')}`,consult,consult,dateOffset(7+i%14),1,pick(['Seguimiento preventivo','Revisión por malestar temporal','Indicaciones médicas temporales']),`expedientes/sinteticos/receta-${i+1}.pdf`,nurseId,`${consult} 14:20:00`]);
    if(i%3===0){
      const treatment=await insert('INSERT INTO tratamientos(id_receta,medicamento,dosis,unidad,via,fecha_inicio,fecha_fin,dosificador_requerido,dosificador_entregado,indicaciones) VALUES (?,?,?,?,?,?,?,?,?,?)',[recipe,pick(medicineNames),2.5,pick(['ml','mg']),pick(['ORAL','TOPICA']),consult,dateOffset(7+i%14),1,1,'Seguir la indicación médica registrada y observar al menor.']);
      await pool.execute('INSERT IGNORE INTO horarios_tratamiento(id_tratamiento,hora) VALUES (?,\'12:15:00\')',[treatment]);
    }
  }

  const attentionMotives=['Revisión por pequeña irritación facial','Observación de temperatura corporal','Acompañamiento después de caída leve','Aplicación de primeros auxilios menores','Seguimiento de un golpe sin lesión visible'];
  for(let i=0;i<140;i++){
    const attendance=await one('SELECT id_asistencia,id_menor,fecha FROM asistencias ORDER BY fecha DESC LIMIT 1 OFFSET ?',[i*17%2600]);
    if(!attendance)continue;
    const exists=await one('SELECT id_atencion FROM atenciones_enfermeria WHERE id_menor=? AND atendido_at=?',[attendance.id_menor,`${attendance.fecha} ${String(10+i%5).padStart(2,'0')}:15:00`]);
    if(exists)continue;
    const attention=await insert('INSERT INTO atenciones_enfermeria(id_menor,id_asistencia,id_usuario,atendido_at,motivo,acciones,requiere_recoleccion) VALUES (?,?,?,?,?,?,?)',[attendance.id_menor,attendance.id_asistencia,nurseId,`${attendance.fecha} ${String(10+i%5).padStart(2,'0')}:15:00`,pick(attentionMotives),pick(['Se realizó valoración y se informó a la educadora.','Se aplicó higiene local y observación durante la jornada.','Se confirmó que el menor se encontraba estable y continuó con sus actividades.']),i%19===0]);
    if(i%4===0){
      await pool.execute('INSERT IGNORE INTO mediciones(id_menor,id_atencion,id_usuario,fecha,peso_kg,talla_cm,tipo) VALUES (?,?,?,?,?,?,\'INCIDENTE\')',[attendance.id_menor,attention,nurseId,attendance.fecha,(12+random()*18).toFixed(3),(82+random()*45).toFixed(2)]);
    }
  }

  for(let i=0;i<120;i++){
    const attendance=await one('SELECT id_asistencia,id_menor,fecha FROM asistencias ORDER BY fecha DESC LIMIT 1 OFFSET ?',[i*13%2600]);
    if(!attendance)continue;
    const link=await one('SELECT id_vinculo FROM menor_persona WHERE id_menor=? AND tipo=\'PRINCIPAL\' LIMIT 1',[attendance.id_menor]);
    if(!link)continue;
    const exists=await one('SELECT id_entrega FROM entregas WHERE id_asistencia=?',[attendance.id_asistencia]);
    if(exists)continue;
    const badge=await one('SELECT id_gafete FROM gafetes WHERE id_menor=? LIMIT 1',[attendance.id_menor]);
    if(!badge)continue;
    await pool.execute('INSERT INTO entregas(id_asistencia,id_vinculo,id_gafete,nombre_portador_gafete,identidad_verificada,metodo_verificacion,confirmacion,evidencia_confirmacion,entregado_at,id_usuario) VALUES (?,?,?,?,1,\'CHECK\',1,?, ?,?)',[attendance.id_asistencia,link.id_vinculo,badge.id_gafete,pick(parentNames),'Identidad confirmada por el personal de recepción.',`${attendance.fecha} 15:${String(10+i%45).padStart(2,'0')}:00`,receptionId]);
  }

  for(let i=0;i<150;i++){
    const attendance=await one('SELECT id_asistencia,id_menor,fecha FROM asistencias ORDER BY fecha DESC LIMIT 1 OFFSET ?',[i*7%2600]);
    if(!attendance)continue;
    const exists=await one('SELECT id_retardo FROM retardos WHERE id_asistencia=?',[attendance.id_asistencia]);
    if(exists)continue;
    const person=await one('SELECT id_persona FROM menor_persona WHERE id_menor=? AND tipo=\'PRINCIPAL\' LIMIT 1',[attendance.id_menor]);
    const state=i%5===0?'PENDIENTE':i%5===1?'RECHAZADO':'APROBADO';
    await pool.execute('INSERT INTO retardos(id_asistencia,id_persona,aviso_at,justificacion,estado,aprobado_por,aprobado_at,anio) VALUES (?,?,?,?,?,?,?,?)',[attendance.id_asistencia,person?.id_persona,`${attendance.fecha} 08:${String(20+i%39).padStart(2,'0')}:00`,pick(['Tráfico intenso en el acceso al fraccionamiento.','Situación médica familiar breve.','Reunión escolar trasladada al inicio de la jornada.','Demora en el transporte público.']),state,state==='APROBADO'?adminId:null,state==='APROBADO'?`${attendance.fecha} 10:30:00`:null,new Date(attendance.fecha+'T12:00:00Z').getUTCFullYear()]);
  }

  for(let i=0;i<childIds.length;i++){
    const child=childIds[i];
    for(let month=-3;month<=0;month++){
      const start=monthFirst(month),end=monthEnd(month);
      let quota=await one('SELECT id_cuota FROM cuotas WHERE id_menor=? AND periodo_inicio=? AND periodo_fin=?',[child,start,end]);
      if(!quota){
        const id=await insert('INSERT INTO cuotas(id_menor,periodo_inicio,periodo_fin,vencimiento,importe,estado) VALUES (?,?,?,?,?,\'PENDIENTE\')',[child,start,end,dateOffset(month===0?5:-20),1850+((i%4)*100)]);
        quota={id_cuota:id};
      }
      if(month<0&&(i+month)%3!==0){
        const paid=await one('SELECT id_pago FROM pagos WHERE id_cuota=?',[quota.id_cuota]);
        if(!paid)await pool.execute('INSERT INTO pagos(id_cuota,importe,pagado_at,metodo,referencia,id_usuario,estado) VALUES (?,?,?, ?,?,?,\'REGISTRADO\')',[quota.id_cuota,1850+((i%4)*100),`${start} 11:25:00`,pick(['TRANSFERENCIA','TARJETA','EFECTIVO']),`FOLIO-${String(i+1).padStart(4,'0')}-${Math.abs(month)}`,adminId]);
      }
      if(i%9===0&&month===0){
        const extension=await one('SELECT id_prorroga FROM prorrogas WHERE id_cuota=?',[quota.id_cuota]);
        if(!extension)await pool.execute('INSERT INTO prorrogas(id_cuota,nueva_fecha,motivo,id_usuario) VALUES (?,?,?,?)',[quota.id_cuota,dateOffset(10),'Solicitud familiar por fecha de pago y acreditación bancaria pendiente.',adminId]);
      }
    }
  }

  for(const table of Object.keys(initial)){
    const [r]=await pool.execute(`SELECT COUNT(*) total FROM ${table}`);
    counts[table]=r[0].total-initial[table];
  }
  await pool.execute("INSERT INTO auditoria_eventos(id_usuario,entidad,entidad_id,accion,detalle) VALUES (NULL,'seeders',?, 'APLICAR_REALISTA',CAST(? AS JSON))",[seed,JSON.stringify({semilla:seed,fecha:dateOffset(0),resumen:'Carga sintética local reproducible'})]);
  console.log('Seeder local completado.');
  console.log('Correos de acceso para perfiles sinteticos:');
  console.log(...administrators.map(v=>v[1]),...teachers.map(v=>v[1]));
  console.log('Cada cuenta creada conserva o recibe la contraseña suministrada en SEED_PASSWORD.');
  console.log('Registros agregados por tabla:',JSON.stringify(counts,null,2));
  console.log('Tablas técnicas excluidas: roles,categorias_edad,configuracion_operativa,sesiones y auditoría automática del sistema.');
  }
}finally{
  await pool.end();
}
