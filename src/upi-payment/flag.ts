// UPI payments are part of the product. They are ON by default; a build can hide them with VITE_UPI_TRIAL_ENABLED=false.
// (A second switch inside the database, "enabled" in upi_trial_settings, set by the Super Administrator at Admin > UPI payments,
// also has to be on before a student can start an order.)
export const upiTrialEnabled = import.meta.env.VITE_UPI_TRIAL_ENABLED !== 'false'
