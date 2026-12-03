<script lang="ts">
	import { onMount } from 'svelte';
	import QRCode from 'qrcode';
	import { auth } from '$lib/local/auth.svelte';
	import { center } from '$lib/local/center.svelte';
	import {
		ROLE_NAME,
		createUser,
		deleteUser,
		listUsers,
		regenerateCard,
		setPassword,
		updateUser,
		type LocalRole,
		type LocalUser
	} from '$lib/local/users';

	let users = $state<LocalUser[]>([]);
	let message = $state<string | null>(null);
	let error = $state<string | null>(null);

	// Alta
	let name = $state('');
	let username = $state('');
	let role = $state<LocalRole>('usuario');
	let password = $state('');

	// Diálogos: contraseña nueva, eliminar y tarjeta recién generada.
	let passwordFor = $state<LocalUser | null>(null);
	let newPassword = $state('');
	let deleting = $state<LocalUser | null>(null);
	let confirmCard = $state<LocalUser | null>(null);
	let card = $state<{ user: LocalUser; svg: string } | null>(null);

	async function refresh() {
		users = await listUsers();
	}
	onMount(refresh);

	function done(result: { error?: string }, ok: string) {
		error = result.error ?? null;
		message = result.error ? null : ok;
		return !result.error;
	}

	async function onCreate(e: SubmitEvent) {
		e.preventDefault();
		if (done(await createUser({ name, username, role, password }), `Usuario «${username.trim().toLowerCase()}» creado.`)) {
			name = '';
			username = '';
			password = '';
			role = 'usuario';
		}
		await refresh();
	}

	async function toggleActive(u: LocalUser) {
		done(await updateUser(u.id, { ...u, active: !u.active }), u.active ? `${u.name} desactivado.` : `${u.name} activado.`);
		await refresh();
	}

	async function changeRole(u: LocalUser, nuevo: LocalRole) {
		done(await updateUser(u.id, { ...u, role: nuevo }), `${u.name} ahora es ${ROLE_NAME[nuevo]}.`);
		await refresh();
	}

	async function onPassword(e: SubmitEvent) {
		e.preventDefault();
		if (!passwordFor) return;
		if (done(await setPassword(passwordFor.id, newPassword), `Contraseña de ${passwordFor.name} cambiada.`)) {
			passwordFor = null;
			newPassword = '';
		}
		await refresh();
	}

	async function onDelete() {
		if (!deleting || !auth.user) return;
		done(await deleteUser(deleting.id, auth.user.id), `${deleting.name} eliminado.`);
		deleting = null;
		await refresh();
	}

	// La tarjeta solo se puede ver al generarla: después solo queda su resumen cifrado.
	async function makeCard(u: LocalUser) {
		confirmCard = null;
		const result = await regenerateCard(u.id);
		if (!done(result, `Tarjeta de ${u.name} generada. Imprímela ahora: no se puede volver a mostrar.`)) return;
		card = {
			user: u,
			svg: await QRCode.toString(result.payload!, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
		};
		await refresh();
	}
</script>

<svelte:head>
	<title>Usuarios · Inventario EDUmind</title>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6 print:hidden">
	<div>
		<h1 class="text-2xl font-bold text-slate-900">Usuarios</h1>
		<p class="text-slate-600">Personas que pueden entrar en este dispositivo, con tarjeta QR o con usuario y contraseña.</p>
	</div>

	{#if message}
		<p class="rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700" role="status">{message}</p>
	{/if}
	{#if error}
		<p class="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</p>
	{/if}

	<section class="card overflow-hidden">
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
					<tr>
						<th class="px-4 py-3 font-semibold">Nombre</th>
						<th class="px-4 py-3 font-semibold">Usuario</th>
						<th class="px-4 py-3 font-semibold">Perfil</th>
						<th class="px-4 py-3 font-semibold">Acceso</th>
						<th class="px-4 py-3 font-semibold">Acciones</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100">
					{#each users as u (u.id)}
						<tr class={u.active ? '' : 'opacity-60'}>
							<td class="px-4 py-3 font-medium text-slate-900">
								{u.name}
								{#if !u.active}<span class="badge ml-1 bg-slate-200 text-slate-600">Desactivado</span>{/if}
								{#if u.id === auth.user?.id}<span class="badge ml-1 bg-brand-50 text-brand-800">Tú</span>{/if}
							</td>
							<td class="px-4 py-3 font-mono text-slate-600">{u.username}</td>
							<td class="px-4 py-3">
								<select
									class="input py-1.5"
									aria-label="Perfil de {u.name}"
									value={u.role}
									onchange={(e) => changeRole(u, e.currentTarget.value as LocalRole)}
								>
									<option value="usuario">{ROLE_NAME.usuario}</option>
									<option value="admin">{ROLE_NAME.admin}</option>
								</select>
							</td>
							<td class="px-4 py-3 text-xs text-slate-600">
								<span class="block">{u.has_password ? 'Con contraseña' : 'Sin contraseña'}</span>
								<span class="block">{u.has_card ? 'Con tarjeta' : 'Sin tarjeta'}</span>
							</td>
							<td class="px-4 py-3">
								<div class="flex flex-wrap gap-2">
									<button class="btn-secondary px-3 py-1.5" onclick={() => (u.has_card ? (confirmCard = u) : makeCard(u))}>
										{u.has_card ? 'Nueva tarjeta' : 'Tarjeta QR'}
									</button>
									<button class="btn-secondary px-3 py-1.5" onclick={() => ((passwordFor = u), (newPassword = ''))}>
										Contraseña
									</button>
									<button class="btn-secondary px-3 py-1.5" onclick={() => toggleActive(u)}>
										{u.active ? 'Desactivar' : 'Activar'}
									</button>
									<button class="btn-secondary px-3 py-1.5" disabled={u.id === auth.user?.id} onclick={() => (deleting = u)}>
										Eliminar
									</button>
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section class="card p-6">
		<h2 class="mb-4 font-semibold text-slate-900">Nuevo usuario</h2>
		<form class="grid gap-4 sm:grid-cols-2" onsubmit={onCreate}>
			<div>
				<label class="label" for="u_name">Nombre y apellidos *</label>
				<input class="input" id="u_name" bind:value={name} required />
			</div>
			<div>
				<label class="label" for="u_username">Usuario *</label>
				<input class="input font-mono" id="u_username" bind:value={username} required autocapitalize="none" placeholder="mgarcia" />
			</div>
			<div>
				<label class="label" for="u_role">Perfil</label>
				<select class="input" id="u_role" bind:value={role}>
					<option value="usuario">{ROLE_NAME.usuario} — cesión de equipos</option>
					<option value="admin">{ROLE_NAME.admin} — todo</option>
				</select>
			</div>
			<div>
				<label class="label" for="u_password">Contraseña {role === 'admin' ? '*' : '(opcional)'}</label>
				<input class="input" id="u_password" type="text" bind:value={password} required={role === 'admin'} autocomplete="off" />
				<p class="mt-1 text-xs text-slate-500">
					{role === 'admin'
						? 'Mínimo 8 caracteres.'
						: 'Mínimo 4 caracteres. Sin contraseña, solo podrá entrar con su tarjeta.'}
				</p>
			</div>
			<div class="sm:col-span-2">
				<button class="btn-primary" type="submit">Crear usuario</button>
			</div>
		</form>
	</section>
</div>

{#if passwordFor}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
		<form class="card w-full max-w-md p-6" onsubmit={onPassword}>
			<h2 class="text-lg font-bold text-slate-900">Contraseña de {passwordFor.name}</h2>
			<label class="label mt-4" for="new_password">Contraseña nueva</label>
			<input class="input" id="new_password" type="text" bind:value={newPassword} required autocomplete="off" />
			<p class="mt-1 text-xs text-slate-500">
				Mínimo {passwordFor.role === 'admin' ? 8 : 4} caracteres. Entrégasela en mano: no se puede consultar después.
			</p>
			<div class="mt-6 flex justify-end gap-2">
				<button class="btn-secondary" type="button" onclick={() => (passwordFor = null)}>Cancelar</button>
				<button class="btn-primary" type="submit">Guardar</button>
			</div>
		</form>
	</div>
{/if}

{#if confirmCard}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
		<div class="card w-full max-w-md p-6">
			<h2 class="text-lg font-bold text-slate-900">Nueva tarjeta para {confirmCard.name}</h2>
			<p class="mt-2 text-slate-600">La tarjeta que tiene ahora dejará de funcionar. Úsalo si la ha perdido o hay que reimprimirla.</p>
			<div class="mt-6 flex justify-end gap-2">
				<button class="btn-secondary" onclick={() => (confirmCard = null)}>Cancelar</button>
				<button class="btn-primary" onclick={() => makeCard(confirmCard!)}>Generar tarjeta nueva</button>
			</div>
		</div>
	</div>
{/if}

{#if deleting}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
		<div class="card w-full max-w-md p-6">
			<h2 class="text-lg font-bold text-slate-900">Eliminar a {deleting.name}</h2>
			<p class="mt-2 text-slate-600">Dejará de poder entrar y su tarjeta dejará de funcionar. No se puede deshacer.</p>
			<div class="mt-6 flex justify-end gap-2">
				<button class="btn-secondary" onclick={() => (deleting = null)}>Cancelar</button>
				<button class="btn-danger" onclick={onDelete}>Sí, eliminar</button>
			</div>
		</div>
	</div>
{/if}

{#if card}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:static print:block print:bg-white print:p-0">
		<div class="card w-full max-w-sm p-6 print:border-0 print:shadow-none">
			<!-- Tarjeta de acceso: lo único que sale al imprimir -->
			<div class="mx-auto w-64 rounded-xl border-2 border-slate-300 p-4 text-center">
				<p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Inventario EDUmind</p>
				<p class="truncate text-xs text-slate-500">{center.name}</p>
				<!-- SVG generado en el navegador por la librería qrcode -->
				<div class="mx-auto my-3 w-44">{@html card.svg}</div>
				<p class="text-lg font-bold text-slate-900">{card.user.name}</p>
				<p class="text-sm text-slate-600">{ROLE_NAME[card.user.role]}</p>
			</div>
			<p class="mt-4 text-sm text-amber-800 print:hidden">
				Imprímela ahora. Al cerrar esta ventana no se puede volver a mostrar; habría que generar otra.
			</p>
			<div class="mt-4 flex justify-end gap-2 print:hidden">
				<button class="btn-secondary" onclick={() => (card = null)}>Cerrar</button>
				<button class="btn-primary" onclick={() => window.print()}>Imprimir</button>
			</div>
		</div>
	</div>
{/if}
