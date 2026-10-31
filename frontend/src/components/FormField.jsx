// One labeled form control with its validation error underneath - used by
// Signup.jsx, Login.jsx, and Account.jsx. Renders a <select> when given
// `options` ([value, label] pairs, like the ones in profileFields.js),
// otherwise an <input>. Any other props (type, value, onChange, maxLength,
// ...) go straight to that control. With useValidatedForm, spread
// fieldProps('name') to fill in id, value, handlers, and error.
function FormField({ id, label, error, options, ...controlProps }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {options ? (
        <select id={id} {...controlProps}>
          <option value="">Select...</option>
          {options.map(([value, optionLabel]) => (
            <option key={value} value={value}>{optionLabel}</option>
          ))}
        </select>
      ) : (
        <input id={id} {...controlProps} />
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}

export default FormField
