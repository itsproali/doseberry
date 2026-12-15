import { router } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useActiveHousehold } from '@/features/households/active-household';
import { PetForm } from '@/features/pets/pet-form';
import { useCreatePet } from '@/features/pets/pets-api';

export default function NewPetScreen() {
  const { household, isOwner } = useActiveHousehold();
  const createPet = useCreatePet(household?.id ?? '');

  if (!household || !isOwner) {
    return (
      <Screen underHeader>
        <EmptyState
          art="petTrio"
          title="Only the owner can add pets"
          body="Ask the household owner to add this pet. You can still log doses for every pet."
        />
      </Screen>
    );
  }

  return (
    <PetForm
      submitLabel="Add pet"
      onSubmit={async (values) => {
        const pet = await createPet.mutateAsync({
          name: values.name,
          species: values.species,
          birthDate: values.birthDate ?? undefined,
          notes: values.notes ?? undefined,
        });
        router.dismiss();
        router.push({ pathname: '/pet/[petId]', params: { petId: pet.id } });
      }}
    />
  );
}
