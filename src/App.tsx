import { cachedCookieStore } from "./observable-cookies.ts";
import "./App.css";

cachedCookieStore.subscribe("count")(() => {
  console.log("count cookie changed", cachedCookieStore.get("count"));
});

function App() {
  return (
    <div className="card">
      <p>
        Clicking the button will increment the count cookie, but react won't
        re-render automatically as there is no state update.
      </p>
      <button
        onClick={() =>
          cachedCookieStore.set(
            "count",
            String(Number(cachedCookieStore.get("count")) + 1)
          )
        }
      >
        count is {cachedCookieStore.get("count")}
      </button>
    </div>
  );
}

export default App;
