import type { ComponentType } from 'react';

import {
	ClockIcon,
	DatabaseIcon,
	HistoryIcon,
	type IconProps,
	QrIcon,
	ServerIcon,
	ShieldIcon,
} from '@/components/icons';

interface Pillar {
	icon: ComponentType<IconProps>;
	title: string;
	description: string;
}

interface WorkflowStep {
	step: string;
	title: string;
	description: string;
}

interface TransportMode {
	name: string;
	tag: string;
	description: string;
	points: readonly string[];
}

interface Decision {
	icon: ComponentType<IconProps>;
	title: string;
	description: string;
	slug: string;
	linkLabel: string;
}

interface Faq {
	question: string;
	answer: string;
}

export const pillars: readonly Pillar[] = [
	{
		icon: ServerIcon,
		title: 'The server is the authority',
		description:
			'Every scan becomes an authenticated API request. The backend resolves the vehicle, checks the employee and current state, and only then allows a transition.',
	},
	{
		icon: DatabaseIcon,
		title: 'Custody changes in one transaction',
		description:
			'Custodian, location, lifecycle status, and history commit together. A failure rolls all of them back, so the record never drifts from reality.',
	},
	{
		icon: HistoryIcon,
		title: 'Nothing is overwritten',
		description:
			'Completed movements, status changes, and handover attempts are append-only. You can always reconstruct how a vehicle reached its current state.',
	},
];

export const workflowSteps: readonly WorkflowStep[] = [
	{
		step: '01',
		title: 'Dispatch outward',
		description:
			'A handler at the current location scans the vehicle QR, picks a destination, and chooses either an in-house runner or a logistics service.',
	},
	{
		step: '02',
		title: 'Take custody',
		description:
			'The runner scans the vehicle QR within 10 minutes to pick it up. A logistics-service move skips the pickup and marks the vehicle in transit immediately.',
	},
	{
		step: '03',
		title: 'Deliver',
		description:
			'The runner scans the assigned destination QR on arrival. For logistics, the destination staff scan the vehicle QR directly.',
	},
	{
		step: '04',
		title: 'Accept receipt',
		description:
			'Destination staff scan the vehicle QR to accept. Custody, location, status, and the movement timeline update in a single transaction.',
	},
];

export const transportModes: readonly TransportMode[] = [
	{
		name: 'Runner',
		tag: 'Employee custody',
		description: 'Custody passes to a named runner and travels with them to the destination.',
		points: [
			'Dispatch waits for the runner to scan the vehicle QR within 10 minutes.',
			'A runner can hold only one vehicle and one live pending handover at a time.',
			'The runner must scan the exact destination chosen at dispatch.',
		],
	},
	{
		name: 'Logistics service',
		tag: 'Location to location',
		description:
			'An external logistics vehicle moves the bike while the system tracks it in transit.',
		points: [
			'Records the logistics vehicle number on the handover and movement history.',
			'Marks the vehicle in transit at dispatch with no acceptance timer.',
			'Destination staff close the handover by scanning the vehicle QR on arrival.',
		],
	},
];

export const decisions: readonly Decision[] = [
	{
		icon: ShieldIcon,
		title: 'Custody as a transactional invariant',
		description:
			'Conditional updates and single transactions back up service validation, so two concurrent scans cannot both claim the same handover or custody change.',
		slug: 'one-vehicle-one-custodian',
		linkLabel: 'Read the custody invariant note',
	},
	{
		icon: QrIcon,
		title: 'QR proves participation, not permission',
		description:
			'Codes carry opaque entity UUIDs only. Authentication, role permissions, and location scope are always enforced by the API.',
		slug: 'qr-proves-participation-not-permission',
		linkLabel: 'Read the QR security note',
	},
	{
		icon: HistoryIcon,
		title: 'Append-only movement history',
		description:
			'Current state and history live in separate tables. Movements and status changes are immutable snapshots written with the state change.',
		slug: 'append-only-movement-history',
		linkLabel: 'Read the history design note',
	},
	{
		icon: ClockIcon,
		title: 'Short-lived transfer reservations',
		description:
			'Pending runner handovers expire after 10 minutes on the server. Logistics handovers stay open until the destination accepts.',
		slug: 'ten-minute-acceptance-window',
		linkLabel: 'Read the expiry window note',
	},
];

export const faqs: readonly Faq[] = [
	{
		question: 'Is VCM an official Vutto or Fitstok product?',
		answer: 'No. VCM is an independent MVP prototype built for demonstration. Every employee, location, registration number, and operational record shown is fictional.',
	},
	{
		question: 'Does possessing a QR code grant access?',
		answer: 'No. QR codes contain opaque identifiers only. The backend checks the signed-in employee, role permissions, location scope, and the vehicle state before any action is allowed.',
	},
	{
		question: 'What happens when a runner does not scan in time?',
		answer: 'The pending request is marked expired on the server and custody does not change. The attempt stays in handover history so the vehicle timeline remains complete.',
	},
	{
		question: 'Does the app work offline?',
		answer: 'No. Offline synchronisation is intentionally out of scope. Every custody change requires server-side validation against the current vehicle state.',
	},
];
