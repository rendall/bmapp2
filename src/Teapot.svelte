<script lang="ts">
  import { Icon, type LucideProps } from '@lucide/svelte'
  let props: LucideProps = $props()
</script>

<Icon iconNode={[]} {...props} class="lucide-teapot">
  <path d="M7 9h11c3 4 2 9-1 11H9c-2-1-3-3-3-5L2 9h3l2 2M19 11c5-4 5 6 0 5M8 6q5-4 10 0M13 4V3" />
</Icon>
