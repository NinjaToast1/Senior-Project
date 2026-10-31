// Form state + per-field validation, shared by Signup.jsx and the sections
// of Account.jsx. Field names are looked up in validateField, so a form
// using this hook should name its fields the same way profileFields.js does.
import { useState } from 'react'
import { validateField } from './profileFields'

export function useValidatedForm(initialForm) {
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState({})
  // A field's error only shows once it's been "touched" (left, or the form
  // submitted), so nobody sees "required" before they've typed anything.
  const [touched, setTouched] = useState({})

  // Set a field's value and re-validate it if it's already been touched.
  // markTouched counts the change itself as touching the field - for inputs
  // like GenrePicker that have no blur event.
  const setField = (field, value, { markTouched = false } = {}) => {
    const nextForm = { ...form, [field]: value }
    setForm(nextForm)
    if (markTouched) {
      setTouched((prev) => ({ ...prev, [field]: true }))
    }

    setErrors((prevErrors) => {
      const nextErrors = { ...prevErrors }
      if (markTouched || touched[field]) {
        nextErrors[field] = validateField(field, value, nextForm)
      }
      // Changing the password can make an already-checked confirmation wrong.
      if (field === 'password' && touched.confirmPassword) {
        nextErrors.confirmPassword = validateField('confirmPassword', nextForm.confirmPassword, nextForm)
      }
      return nextErrors
    })
  }

  // Mark a field as "touched" and validate it - when the user leaves it.
  const touchField = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }))
    setErrors((prev) => ({ ...prev, [field]: validateField(field, form[field], form) }))
  }

  // Get the error message for a field if it has been touched.
  const fieldError = (field) => (touched[field] ? errors[field] : '')

  // Everything a <FormField> needs for one field, ready to spread:
  // <FormField label="Age" {...fieldProps('age')} />
  const fieldProps = (field) => ({
    id: field,
    value: form[field],
    onChange: (event) => setField(field, event.target.value),
    onBlur: () => touchField(field),
    error: fieldError(field),
  })

  // Validate every field and mark them all touched, so every error shows.
  // Returns true if the form is valid.
  const validateAll = () => {
    const allErrors = {}
    for (const field of Object.keys(form)) {
      const message = validateField(field, form[field], form)
      if (message) allErrors[field] = message
    }
    setErrors(allErrors)
    setTouched(Object.fromEntries(Object.keys(form).map((field) => [field, true])))
    return Object.keys(allErrors).length === 0
  }

  // Replace the form's values and clear all errors - e.g. emptying the
  // password fields after a successful change.
  const reset = (nextForm) => {
    setForm(nextForm)
    setErrors({})
    setTouched({})
  }

  return { form, setField, fieldProps, fieldError, validateAll, reset }
}
