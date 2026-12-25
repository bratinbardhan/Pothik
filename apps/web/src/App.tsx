import { BrowserRouter } from "react-router-dom";
import { PothikMotionProvider } from "@/design-system/motion";
import { AppRouter } from "@/routes/AppRouter";

export function App() {
  return (
    <PothikMotionProvider>
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
    </PothikMotionProvider>
  );
}

export default App;
