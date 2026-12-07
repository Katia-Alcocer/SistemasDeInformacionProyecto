import {z} from 'zod';
import {positiveId} from '../menores/menores.validation.js';
export const activitySchema=z.object({
  titulo:z.string().trim().min(3).max(160),
  descripcion:z.string().trim().max(2000).nullable().default(null),
  fecha:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  id_grupo:positiveId.optional(),
  participantes:z.array(z.object({id_asistencia:positiveId,observaciones:z.string().trim().max(1000).nullable().default(null)}).strict()).max(200).default([]),
}).strict().refine(v=>new Set(v.participantes.map(p=>p.id_asistencia)).size===v.participantes.length);
