// UPI-TRIAL (temporary, removable). The whole feature is behind this one build-time switch.
// Set VITE_UPI_TRIAL_ENABLED=true in .env.local to see the trial pages. When it is not "true" nothing from src/upi-payment is shown.
// (A second switch inside the database, "enabled" in upi_trial_settings, also has to be on before a student can start an order.)
export const upiTrialEnabled = import.meta.env.VITE_UPI_TRIAL_ENABLED === 'true'
