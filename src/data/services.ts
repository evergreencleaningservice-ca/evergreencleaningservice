/**
 * Full service names are saved with the lead and used in notifications.
 * Older leads keep their original free-text values.
 */
export const QUOTE_SERVICES = [
  'Office Cleaning',
  'Commercial Cleaning',
  'Janitorial Services',
  'Industrial & Warehouse Cleaning',
  'Post-Construction Cleaning',
  'Property Management and Building Maintenance',
  'Carpet & Floor Care',
  'Disinfection Cleaning',
  'Emergency Cleaning',
  'Pressure Washing',
  'Graffiti Removal',
] as const;

/** Visitors can describe other work in Additional comments. */
export const SERVICE_OTHER = 'Other';

/** Dropdown choices after the empty prompt. */
export const SERVICE_OPTIONS = [...QUOTE_SERVICES, SERVICE_OTHER] as const;

export type ServiceOption = (typeof SERVICE_OPTIONS)[number];

/** Short labels keep the dropdown readable in the service-page sidebar. */
export const SERVICE_LABELS: Record<ServiceOption, string> = {
  'Office Cleaning': 'Office',
  'Commercial Cleaning': 'Commercial',
  'Janitorial Services': 'Janitorial',
  'Industrial & Warehouse Cleaning': 'Industrial',
  'Post-Construction Cleaning': 'Post-Construction',
  'Property Management and Building Maintenance': 'Maintenance',
  'Carpet & Floor Care': 'Carpet & Floor Care',
  'Disinfection Cleaning': 'Disinfection Cleaning',
  'Emergency Cleaning': 'Emergency Cleaning',
  'Pressure Washing': 'Pressure Washing',
  'Graffiti Removal': 'Graffiti Removal',
  Other: 'Other',
};
