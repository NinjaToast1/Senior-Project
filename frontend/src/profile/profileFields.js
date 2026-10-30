// Profile field options and validation, shared by Signup.jsx and Account.jsx
// so sign-up and editing always enforce the same rules. The backend
// re-checks all of this in backend/schemas.py.

// US states + DC, matching the location column's two-letter codes.
export const STATE_OPTIONS = [
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'],
  ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'],
  ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'],
  ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'],
  ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'],
  ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'],
  ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'],
  ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'],
  ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'],
  ['OK', 'Oklahoma'], ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'],
  ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'],
  ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
]

// Values must match VALID_GENDERS in backend/schemas.py.
export const GENDER_OPTIONS = [
  ['female', 'Female'],
  ['male', 'Male'],
  ['NB', 'Non-binary'],
  ['N', 'Prefer not to say'],
]

// Checks the form field for validity and returns an error message if invalid, or an empty string if valid.
export function validateField(field, value, form) {
  switch (field) {
    case 'username': {
      const trimmed = value.trim()
      if (!trimmed) return 'Username is required'
      if (trimmed.length < 3) return 'Must be at least 3 characters'
      if (trimmed.length > 20) return 'Must be 20 characters or fewer'
      if (!/^[A-Za-z0-9_]+$/.test(trimmed)) return 'Only letters, numbers, and underscores'
      return ''
    }
    // Only on the account page's change-password form. Not checked against
    // the password rules - it just has to match what's already saved.
    case 'currentPassword':
      return value ? '' : 'Enter your current password'
    case 'password': {
      if (!value) return 'Password is required'
      if (value.length < 8) return 'Must be at least 8 characters'
      if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return 'Must include a letter and a number'
      return ''
    }
    case 'confirmPassword': {
      if (!value) return 'Please confirm your password'
      if (value !== form.password) return 'Passwords do not match'
      return ''
    }
    case 'age': {
      if (!value) return 'Age is required'
      const parsed = Number(value)
      if (!Number.isInteger(parsed)) return 'Must be a whole number'
      if (parsed < 13) return 'You must be at least 13'
      if (parsed > 120) return 'Enter a valid age'
      return ''
    }
    case 'gender':
      return value ? '' : 'Please select an option'
    case 'location':
      return value ? '' : 'Please select your state'
    case 'genrePreferences':
      return Object.keys(value).length > 0 ? '' : 'Pick at least one genre (like or dislike)'
    default:
      return ''
  }
}
