// One labeled form control with its validation error underneath. Renders a
// <select> when given `options` ([value, label] pairs), otherwise an <input>,
// and passes any other props straight to that control.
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
