import { BASE_PATH } from "@/lib/base";

/** Said in words when the station list cannot be read: no list is ever guessed. */
export function StationListGap({ path }: { path: string }) {
  return (
    <div className="oi-gap oi-block" role="status">
      <p>The station list could not be read just now, so no stations are listed.</p>
      <p className="mt-2">
        {/* A plain link: a full reload asks the server to read the list again. */}
        <a className="oi-btn" href={`${BASE_PATH}${path}`}>
          Try again
        </a>
      </p>
    </div>
  );
}
