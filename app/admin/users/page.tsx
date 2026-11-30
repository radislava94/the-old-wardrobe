import { setUserBlocked } from "@/lib/admin/user-actions";
import { adminText } from "@/lib/admin/lang";
import { countryLabel, listPeople } from "@/lib/admin/read";

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { copy } = await adminText();
  const query = (await searchParams).q ?? "";
  const people = await listPeople(query);
  return (
    <section className="admin-page">
      <h1>{copy.users.title}</h1>
      <p className="lead">{copy.users.lead}</p>
      <form className="admin-new" action="/admin/users" method="get">
        <label>
          <span>{copy.users.search}</span>
          <input name="q" defaultValue={query} />
        </label>
        <button type="submit" className="btn btn-ghost">
          {copy.users.search}
        </button>
      </form>
      {people.length === 0 ? <p className="admin-note">{copy.users.empty}</p> : null}
      <ul className="admin-list">
        {people.map((person) => (
          <li key={person.id}>
            <div>
              <h2>{person.name}</h2>
              <p>
                @{person.handle} · {countryLabel(person.country)}
                {person.city ? ` · ${person.city}` : ""}
              </p>
              <p>{person.email ?? copy.users.noEmail}</p>
              <p>{person.blocked ? copy.users.blocked : copy.users.active}</p>
            </div>
            <form action={setUserBlocked.bind(null, person.id, !person.blocked)}>
              <button type="submit" className="btn btn-primary">
                {person.blocked ? copy.users.unblock : copy.users.block}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
