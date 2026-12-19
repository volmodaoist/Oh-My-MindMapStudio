# CodeTab regression

## Trailing CodeTab %%id:tail-fixture%%

Opening body stays independent of the tab block.

- First child
- Second child

````tab
tab: Overview
```sh
printf '%s\n' 'A short command in the trailing content for the isolated editor test'
```

tab: Details
Additional notes for testing tab switching and editing.
````
