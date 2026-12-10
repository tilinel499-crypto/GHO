import AppRoutes from "./routes/AppRoutes";
import { OperationsProvider } from "./context/OperationsContext";
import { AuthProvider } from "./context/AuthContext";

function App() {
  return (
    <AuthProvider>
      <OperationsProvider>
        <AppRoutes />
      </OperationsProvider>
    </AuthProvider>
  );
}

export default App;
