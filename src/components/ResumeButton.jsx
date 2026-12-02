import { Download } from "./Icons";
import { profile } from "../constants";

// A link that downloads the resume PDF. The file is built from src/resume/resume.js by
// `npm run resume` (it runs before every dev start and build), so visitors only fetch the PDF.
const ResumeButton = ({ className = "", label = "Resume", iconSize = 16, onClick }) => (
  <a
    href="resume.pdf"
    download={`${profile.name.replace(/\s+/g, "_")}_Resume.pdf`}
    onClick={onClick}
    className={className}
  >
    {label} <Download size={iconSize} />
  </a>
);

export default ResumeButton;
