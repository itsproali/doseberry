import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function HistoryScreen() {
  // Dose history arrives in M8; user-reported outcomes stay distinct from inferred overdue states.
  return (
    <Screen title="History" subtitle="Recent dose outcomes for your household.">
      <EmptyState
        art="doseLog"
        title="Your care diary"
        body="Every dose you or a caregiver marks as given or skipped lands here, so nobody has to wonder."
      />
    </Screen>
  );
}
