import { router, useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { PetForm } from '@/features/pets/pet-form';
import { usePet, useUpdatePet } from '@/features/pets/pets-api';

export default function EditPetScreen() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const { data: pet } = usePet(petId);
  const updatePet = useUpdatePet(petId);

  if (!pet) {
    return (
      <Screen underHeader>
        <EmptyState art="petTrio" title="Pet not found" body="It may have been archived." />
      </Screen>
    );
  }

  return (
    <PetForm
      initial={pet}
      submitLabel="Save changes"
      onSubmit={async (values) => {
        await updatePet.mutateAsync(values);
        router.back();
      }}
    />
  );
}
