import { setupServer } from 'msw/node';
import { handlersAdmin } from './handlers/admin.js';
import { handlersUsuarios } from './handlers/admin.usuarios.js';
import { handlersAdminAreas } from './handlers/admin.areas.js';
import { handlersAdminCategorias } from './handlers/admin.categorias.js';
import { handlersAuth } from './handlers/auth.js';
import { handlersAreas } from './handlers/areas.js';
import { handlersDashboard } from './handlers/dashboard.js';
import { handlersGestion } from './handlers/gestion.js';
import { handlersSolicitudes } from './handlers/solicitudes.js';

// Los handlers por recurso se agregan en cada feature (contratos de docs/02-diseno/api-rest.md).
export const handlers = [
  ...handlersAdminCategorias,
  ...handlersAdminAreas,
  ...handlersGestion,
  ...handlersDashboard,
  ...handlersSolicitudes,
  ...handlersAreas,
  ...handlersAdmin,
  ...handlersUsuarios,
  ...handlersAuth,
];

export const server = setupServer(...handlers);
