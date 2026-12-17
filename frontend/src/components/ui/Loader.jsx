export function Loader({ title = "Loading", message = "Please wait..." }) {
  return (
    <div className="api-message">
      <span className="spinner" />
      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  );
}
