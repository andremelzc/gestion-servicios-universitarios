import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { reiniciarUsuarios } from '../../../test/handlers/admin.usuarios.js';
import { problema } from '../../../test/handlers/gestion.js';
import { server } from '../../../test/server.js';
import { renderizarUsuarios } from '../../../test/renderUsuarios.jsx';

beforeEach(() => reiniciarUsuarios());

const fila = async (nombre) => within(await screen.findByRole('row', { name: new RegExp(nombre) }));

describe('UsuariosPage: sesión de un usuario (ADR-016 · #433)', () => {
  it('muestra la columna "Sesión activa" con Sí/No según sesionActiva', async () => {
    renderizarUsuarios();
    expect(await screen.findByRole('columnheader', { name: 'Sesión activa' })).toBeInTheDocument();

    expect((await fila('Luis Gómez')).getByText('Sí')).toBeVisible();
    expect((await fila('Ana Rojas')).getByText('No')).toBeVisible();
  });

  it('sin sesión activa la acción está deshabilitada y el motivo se ve como texto', async () => {
    renderizarUsuarios();
    const ana = await fila('Ana Rojas');
    const boton = ana.getByRole('button', { name: 'Cerrar sesión de Ana Rojas' });

    expect(boton).toHaveAttribute('aria-disabled', 'true');
    expect(boton).toHaveAccessibleDescription('Sin sesión activa.');
    expect(ana.getByText('Sin sesión activa.')).toBeVisible();
    await userEvent.click(boton);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('la cuenta propia no ofrece cerrar la sesión y explica por qué', async () => {
    renderizarUsuarios({ idSesion: 2 });
    const luis = await fila('Luis Gómez');
    expect(luis.getByRole('button', { name: 'Cerrar sesión de Luis Gómez' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(luis.getByText(/Es tu sesión actual/)).toBeVisible();
  });

  it('pide confirmación nombrando al usuario y, al confirmar, cierra y actualiza la fila', async () => {
    renderizarUsuarios();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cerrar sesión de Luis Gómez' }),
    );
    const dialogo = within(
      screen.getByRole('alertdialog', { name: 'Cerrar la sesión de Luis Gómez' }),
    );
    expect(dialogo.getByText(/Luis Gómez saldrá de inmediato/)).toBeVisible();

    await userEvent.click(dialogo.getByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Sesión de «Luis Gómez» cerrada.');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(async () => expect((await fila('Luis Gómez')).getByText('No')).toBeVisible());
    expect(
      (await fila('Luis Gómez')).getByRole('button', { name: 'Cerrar sesión de Luis Gómez' }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('cancelar no envía nada', async () => {
    let enviado = false;
    server.use(
      http.delete('*/api/v1/admin/usuarios/:id/sesion', () => {
        enviado = true;
      }),
    );
    renderizarUsuarios();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cerrar sesión de Luis Gómez' }),
    );
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancelar' }),
    );

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(enviado).toBe(false);
  });

  it('un 409 (la sesión ya no existía) deja el diálogo abierto con el motivo y refresca la fila', async () => {
    server.use(
      http.delete('*/api/v1/admin/usuarios/:id/sesion', ({ request }) =>
        problema(
          409,
          'conflicto',
          'Conflicto',
          'El usuario no tiene una sesión activa.',
          new URL(request.url).pathname,
        ),
      ),
    );
    renderizarUsuarios();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cerrar sesión de Luis Gómez' }),
    );
    const dialogo = within(screen.getByRole('alertdialog'));
    await userEvent.click(dialogo.getByRole('button', { name: 'Cerrar sesión' }));

    expect(await dialogo.findByRole('alert')).toHaveTextContent(
      'El usuario no tiene una sesión activa.',
    );
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
