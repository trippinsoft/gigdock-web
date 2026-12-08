import { HostedPreview, type HostedPreviewProps } from "../../HostedPreview";

export default function BuilderPreviewPage(props: HostedPreviewProps) {
  return <HostedPreview {...props} builder />;
}
