import { profile } from "../constants";

const Footer = () => (
  <footer className="border-t border-line">
    <div className="mx-auto flex max-w-[1180px] flex-wrap justify-between gap-x-6 gap-y-3 px-5 py-8 sm:px-8 text-sm text-muted">
      <span>
        {/* ponytail: the year in the prerendered HTML is the build year. After New Year React notices
            the difference and re-renders the page in the browser until the next deploy. */}
        © {new Date().getFullYear()} {profile.name}
      </span>
      <span>{profile.location}</span>
    </div>
  </footer>
);

export default Footer;
